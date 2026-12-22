import { convertToModelMessages, stepCountIs, streamText, type UIMessage } from "ai";
import { z } from "zod";
import { getAiModel, getAiNotConfiguredMessage } from "@/lib/ai/provider";
import { buildPlannerAiTools, normalizeAiAutoApply } from "@/lib/ai/tools";
import { getPortalConfig } from "@/lib/admin/portal-config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError, requireHumanJsonMutation } from "@/lib/security/route-helper";
import type { Json } from "@/types/database";

const chatBodySchema = z.object({
  conversationId: z.string().uuid().optional(),
  messages: z.array(z.custom<UIMessage>()).min(1).max(80),
});

function extractTextFromUIMessage(msg: UIMessage): string {
  return msg.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text" && typeof p.text === "string")
    .map((p) => p.text)
    .join("\n")
    .trim();
}

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireHumanJsonMutation(request, "ai:chat", 40, 256 * 1024);
    if (!auth.ok) return auth.response;

    const aiModel = getAiModel();
    if (!aiModel) {
      return noStoreJson(
        {
          error: getAiNotConfiguredMessage(),
          code: "AI_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    const { db, ctx, body } = auth.value;
    const parsed = chatBodySchema.parse(body);

    const [{ data: profile }, { data: settings }, portalCfg] = await Promise.all([
      db
        .from("profiles")
        .select("name, timezone, language, country_code, state_code, district_name, city_name")
        .eq("id", ctx.userId)
        .maybeSingle(),
      db
        .from("settings")
        .select("ai_auto_apply, time_format, week_start")
        .eq("user_id", ctx.userId)
        .maybeSingle(),
      getPortalConfig(),
    ]);

    const timezone = profile?.timezone ?? "UTC";
    const autoApply = normalizeAiAutoApply(settings?.ai_auto_apply);
    const userCtx = { ...ctx, timezone };

    const lastMessage = parsed.messages[parsed.messages.length - 1];
    const lastUserText =
      lastMessage && lastMessage.role === "user"
        ? extractTextFromUIMessage(lastMessage)
        : "";

    let conversationId = parsed.conversationId;
    if (conversationId) {
      const { data: existingConv } = await db
        .from("ai_conversations")
        .select("id")
        .eq("id", conversationId)
        .eq("user_id", ctx.userId)
        .maybeSingle();
      if (!existingConv) {
        conversationId = undefined;
      }
    }

    if (!conversationId) {
      const defaultTitle =
        lastUserText.slice(0, 60) || "IN NET Planning Session";
      const { data: createdConv, error: convErr } = await db
        .from("ai_conversations")
        .insert({
          user_id: ctx.userId,
          title: defaultTitle,
        })
        .select("id")
        .single();
      if (convErr || !createdConv) {
        return noStoreJson(
          { error: convErr?.message ?? "Failed to create conversation" },
          { status: 500 }
        );
      }
      conversationId = createdConv.id;
    }

    if (lastUserText) {
      await db.from("ai_messages").insert({
        conversation_id: conversationId,
        user_id: ctx.userId,
        role: "user",
        content: lastUserText,
        metadata: { parts: lastMessage?.parts ?? [] } as unknown as Json,
      });
    }

    const nowIso = new Date().toISOString();
    let verifiedKbSnippets: string[] = [];
    try {
      const admin = createSupabaseAdminClient();
      const { data: kbRows } = await admin
        .from("ai_knowledge_base")
        .select("title, answer_en, answer_ta")
        .eq("is_active", true)
        .limit(10);
      verifiedKbSnippets = (kbRows ?? []).map(
        (k) => `- ${k.title}: ${k.answer_en}${k.answer_ta ? ` (TA: ${k.answer_ta})` : ""}`
      );
    } catch {
      // Pre-migration graceful fallback
    }

    const locationLine = [
      profile?.country_code,
      profile?.state_code,
      profile?.district_name,
      profile?.city_name,
    ]
      .filter(Boolean)
      .join(", ");

    const systemPrompt = [
      "You are the IN NET Calendar AI planning assistant (powered by IN NET CREATIONS).",
      `Current UTC timestamp: ${nowIso}. User timezone: ${timezone}. User language: ${profile?.language ?? "en"}.`,
      profile?.name ? `User name: ${profile.name}.` : "",
      locationLine ? `User saved region: ${locationLine}.` : "",
      "Preferences: " +
        `time_format=${settings?.time_format ?? "12h"}, week_start=${settings?.week_start ?? "monday"}.`,
      portalCfg.aiConfig.personality ? `Personality: ${portalCfg.aiConfig.personality}` : "",
      portalCfg.aiConfig.systemInstructions ? `Admin instructions: ${portalCfg.aiConfig.systemInstructions}` : "",
      portalCfg.aiConfig.disabledTopics.length > 0
        ? `Disabled topics (politely refuse): ${portalCfg.aiConfig.disabledTopics.join(", ")}`
        : "",
      verifiedKbSnippets.length > 0
        ? `Verified Knowledge Base:\n${verifiedKbSnippets.join("\n")}`
        : "",
      "Rules:",
      "- Always use tools backed by real database operations; never invent IDs, tasks, events, or official holiday dates.",
      "- For questions about holidays, festivals, observances, or regional events, call get_global_and_regional_events and clearly distinguish 'confirmed' dates from 'provisional' or 'traditional-window' estimates.",
      "- If verified dates or KB guidance do not cover the user's question, call record_unanswered_question and tell the user clearly instead of guessing.",
      "- For edits or deletes, call update_task / delete_task / update_event / delete_event so the user gets an interactive confirmation card when auto-apply is off.",
      "- Explain clearly when you create, complete, propose changes, or find free slots. Be concise, practical, and friendly.",
    ]
      .filter(Boolean)
      .join("\n");

    const modelMessages = await convertToModelMessages(
      parsed.messages.map((msg) => ({
        role: msg.role,
        parts: msg.parts,
        metadata: msg.metadata,
      }))
    );

    const modelId = aiModel.modelId;
    const tools = buildPlannerAiTools(db, userCtx, autoApply);

    const result = streamText({
      model: aiModel.model,
      system: systemPrompt,
      messages: modelMessages,
      tools,
      stopWhen: stepCountIs(5),
      onFinish: async ({ text, steps }) => {
        try {
          const recordedTools = steps.flatMap((step) =>
            (step.toolResults ?? []).map((tr) => ({
              toolCallId: tr.toolCallId,
              toolName: tr.toolName,
              output: tr.output,
            }))
          );
          await db.from("ai_messages").insert({
            conversation_id: conversationId!,
            user_id: ctx.userId,
            role: "assistant",
            content: text || null,
            tool_calls: (recordedTools.length > 0
              ? recordedTools
              : null) as unknown as Json,
            metadata: { model: modelId } as unknown as Json,
          });
        } catch (persistErr) {
          console.error("Failed to persist AI message:", persistErr);
        }
      },
    });

    const response = result.toUIMessageStreamResponse();
    response.headers.set("X-AI-Conversation-Id", conversationId ?? "");
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (err) {
    return handleOperationError(err, "AI chat request failed");
  }
}

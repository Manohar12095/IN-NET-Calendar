import { anthropic } from "@ai-sdk/anthropic";
import { convertToModelMessages, stepCountIs, streamText, type UIMessage } from "ai";
import { z } from "zod";
import { buildPlannerAiTools, normalizeAiAutoApply } from "@/lib/ai/tools";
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

    if (!process.env.ANTHROPIC_API_KEY) {
      return noStoreJson(
        {
          error:
            "AI assistant is not configured yet. Add ANTHROPIC_API_KEY in .env.local or Vercel environment variables to enable Claude planning chat.",
          code: "AI_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    const { db, ctx, body } = auth.value;
    const parsed = chatBodySchema.parse(body);

    const [{ data: profile }, { data: settings }] = await Promise.all([
      db
        .from("profiles")
        .select("name, timezone")
        .eq("id", ctx.userId)
        .maybeSingle(),
      db
        .from("settings")
        .select("ai_auto_apply, time_format, week_start")
        .eq("user_id", ctx.userId)
        .maybeSingle(),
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
    const systemPrompt = [
      "You are the IN NET Calendar AI planning assistant (powered by IN NET CREATIONS).",
      `Current UTC timestamp: ${nowIso}. User timezone: ${timezone}.`,
      profile?.name ? `User name: ${profile.name}.` : "",
      "Preferences: " +
        `time_format=${settings?.time_format ?? "12h"}, week_start=${settings?.week_start ?? "monday"}.`,
      "Rules:",
      "- Always use tools backed by real database operations; never invent IDs, tasks, or events.",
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

    const modelId =
      process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5-20250929";
    const tools = buildPlannerAiTools(db, userCtx, autoApply);

    const result = streamText({
      model: anthropic(modelId),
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

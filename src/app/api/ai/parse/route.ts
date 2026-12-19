import { generateText, Output } from "ai";
import { z } from "zod";
import { getAiModel } from "@/lib/ai/provider";
import { parseQuickAddLocally } from "@/lib/engines/nlp-parser";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError, requireHumanJsonMutation } from "@/lib/security/route-helper";

const parseBodySchema = z.object({
  text: z.string().trim().min(1).max(600),
});

const llmFallbackSchema = z.object({
  kind: z.enum(["task", "event"]),
  title: z.string().min(1).max(300),
  due_at: z.string().nullable(),
  start_at: z.string().nullable(),
  end_at: z.string().nullable(),
  urgency: z.enum(["emergency", "high", "medium", "low"]).nullable(),
  category_name: z.string().nullable(),
  rrule: z.string().nullable(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireHumanJsonMutation(request, "ai:parse", 90);
    if (!auth.ok) return auth.response;

    const { db, ctx, body } = auth.value;
    const { text } = parseBodySchema.parse(body);
    const { data: profile } = await db
      .from("profiles")
      .select("timezone")
      .eq("id", ctx.userId)
      .maybeSingle();

    const timezone = profile?.timezone ?? "UTC";
    // Always run local deterministic NLP first (Rule 9)
    const localParsed = parseQuickAddLocally(text, timezone);
    const fastModel = getAiModel({ fast: true });

    if (!localParsed.needsLlmFallback || !fastModel) {
      return noStoreJson({
        source: "local",
        parsed: localParsed,
        llmConfigured: Boolean(fastModel),
      });
    }

    try {
      const { output } = await generateText({
        model: fastModel.model,
        output: Output.object({ schema: llmFallbackSchema }),
        prompt: [
          `Extract task or event details from: "${text}"`,
          `Current ISO UTC time: ${new Date().toISOString()}`,
          `User timezone: ${timezone}`,
          "Return ISO 8601 UTC timestamps with Z suffix when dates/times are mentioned, otherwise null.",
        ].join("\n"),
      });

      return noStoreJson({
        source: "llm_fallback",
        parsed: {
          ...localParsed,
          title: output.title || localParsed.title,
          dueAt: output.due_at ?? localParsed.dueAt,
          urgency: output.urgency ?? localParsed.urgency,
          urgencyIsManual: Boolean(output.urgency) || localParsed.urgencyIsManual,
          categoryName: output.category_name ?? localParsed.categoryName,
          rrule: output.rrule ?? localParsed.rrule,
          kind: output.kind,
          startAt: output.start_at,
          endAt: output.end_at,
        },
        llmConfigured: true,
      });
    } catch {
      return noStoreJson({
        source: "local_fallback_on_error",
        parsed: localParsed,
        llmConfigured: true,
      });
    }
  } catch (err) {
    return handleOperationError(err, "Failed to parse input");
  }
}

import { anthropic } from "@ai-sdk/anthropic";
import { generateText, Output } from "ai";
import { z } from "zod";
import { createEvent } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError, requireHumanJsonMutation } from "@/lib/security/route-helper";

const timetableExtractRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("extract"),
    imageBase64: z.string().min(20).max(4_000_000),
    mediaType: z
      .enum(["image/png", "image/jpeg", "image/webp"])
      .default("image/png"),
  }),
  z.object({
    mode: z.literal("commit"),
    categoryId: z.string().uuid().nullable().optional(),
    events: z
      .array(
        z.object({
          title: z.string().min(1).max(300),
          location: z.string().max(300).nullable().optional(),
          start_at: z.string().datetime({ offset: true }),
          end_at: z.string().datetime({ offset: true }),
          rrule: z.string().max(400).nullable().optional(),
        })
      )
      .min(1)
      .max(60),
  }),
]);

const extractedTimetableSchema = z.object({
  events: z.array(
    z.object({
      title: z.string(),
      location: z.string().nullable(),
      day_of_week: z.enum(["MO", "TU", "WE", "TH", "FR", "SA", "SU"]),
      start_hhmm: z.string().describe("24-hour HH:MM start time"),
      end_hhmm: z.string().describe("24-hour HH:MM end time"),
    })
  ),
});

function buildNextWeekOccurrencePair(
  dayCode: "MO" | "TU" | "WE" | "TH" | "FR" | "SA" | "SU",
  startHhmm: string,
  endHhmm: string
): { start_at: string; end_at: string; rrule: string } {
  const dayMap: Record<string, number> = {
    SU: 0,
    MO: 1,
    TU: 2,
    WE: 3,
    TH: 4,
    FR: 5,
    SA: 6,
  };
  const now = new Date();
  const targetDay = dayMap[dayCode] ?? 1;
  const diff = (targetDay - now.getUTCDay() + 7) % 7;
  const baseDate = new Date(now);
  baseDate.setUTCDate(baseDate.getUTCDate() + diff);

  const [sh = "09", sm = "00"] = startHhmm.split(":");
  const [eh = "10", em = "00"] = endHhmm.split(":");

  const start = new Date(baseDate);
  start.setUTCHours(Number(sh) || 9, Number(sm) || 0, 0, 0);

  const end = new Date(baseDate);
  end.setUTCHours(Number(eh) || 10, Number(em) || 0, 0, 0);
  if (end <= start) {
    end.setTime(start.getTime() + 3600_000);
  }

  return {
    start_at: start.toISOString(),
    end_at: end.toISOString(),
    rrule: `FREQ=WEEKLY;BYDAY=${dayCode}`,
  };
}

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireHumanJsonMutation(
      request,
      "import:timetable",
      15,
      5 * 1024 * 1024
    );
    if (!auth.ok) return auth.response;

    const { db, ctx, body } = auth.value;
    const parsed = timetableExtractRequestSchema.parse(body);

    if (parsed.mode === "commit") {
      let createdCount = 0;
      for (const item of parsed.events) {
        await createEvent(db, ctx, {
          title: item.title,
          location: item.location ?? null,
          start_at: item.start_at,
          end_at: item.end_at,
          all_day: false,
          rrule: item.rrule ?? null,
          category_id: parsed.categoryId ?? null,
        });
        createdCount += 1;
      }
      return noStoreJson({ createdCount }, { status: 201 });
    }

    if (!process.env.ANTHROPIC_API_KEY) {
      return noStoreJson(
        {
          error:
            "AI timetable vision extraction requires ANTHROPIC_API_KEY. Use .ics upload in the meantime or add ANTHROPIC_API_KEY in .env.local.",
          code: "AI_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    const base64Clean = parsed.imageBase64.replace(/^data:[^;]+;base64,/, "");
    const modelId =
      process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5-20250929";

    const { output } = await generateText({
      model: anthropic(modelId),
      output: Output.object({ schema: extractedTimetableSchema }),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Extract every weekly recurring class, lecture, or work shift from this timetable image into structured entries.",
            },
            {
              type: "image",
              image: base64Clean,
              mediaType: parsed.mediaType,
            },
          ],
        },
      ],
    });

    const previewEvents = output.events.map((item) => {
      const timing = buildNextWeekOccurrencePair(
        item.day_of_week,
        item.start_hhmm,
        item.end_hhmm
      );
      return {
        title: item.title,
        location: item.location,
        day_of_week: item.day_of_week,
        start_at: timing.start_at,
        end_at: timing.end_at,
        rrule: timing.rrule,
      };
    });

    return noStoreJson({ preview: true, events: previewEvents });
  } catch (err) {
    return handleOperationError(err, "Failed to process timetable");
  }
}

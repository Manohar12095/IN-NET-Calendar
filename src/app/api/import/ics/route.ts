import { z } from "zod";
import { parseIcsTextToEvents } from "@/lib/interop/ics-helpers";
import { createEvent, getUserTimezone } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError, requireHumanJsonMutation } from "@/lib/security/route-helper";

const importIcsSchema = z.object({
  icsText: z.string().min(10).max(400_000),
  confirm: z.boolean().optional().default(true),
  categoryId: z.string().uuid().nullable().optional(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireHumanJsonMutation(
      request,
      "import:ics",
      20,
      512 * 1024
    );
    if (!auth.ok) return auth.response;

    const { db, ctx, body } = auth.value;
    const parsed = importIcsSchema.parse(body);
    const timezone = await getUserTimezone(db, ctx);
    const parsedEvents = parseIcsTextToEvents(parsed.icsText, timezone);

    if (!parsed.confirm) {
      return noStoreJson({
        preview: true,
        count: parsedEvents.length,
        events: parsedEvents.slice(0, 100),
      });
    }

    let createdCount = 0;
    const errors: string[] = [];

    for (const ev of parsedEvents.slice(0, 200)) {
      try {
        await createEvent(db, ctx, {
          title: ev.title,
          description: ev.description,
          location: ev.location,
          start_at: ev.start_at,
          end_at: ev.end_at,
          all_day: ev.all_day,
          rrule: ev.rrule,
          rrule_exceptions: ev.rrule_exceptions,
          timezone: ev.timezone,
          category_id: parsed.categoryId ?? null,
        });
        createdCount += 1;
      } catch (err) {
        errors.push(
          `${ev.title}: ${err instanceof Error ? err.message : "Invalid event"}`
        );
      }
    }

    return noStoreJson(
      {
        imported: true,
        totalParsed: parsedEvents.length,
        createdCount,
        errors: errors.slice(0, 10),
      },
      { status: 201 }
    );
  } catch (err) {
    return handleOperationError(err, "Failed to import ICS file");
  }
}

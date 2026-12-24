import { buildIcsFromEvents } from "@/lib/interop/ics-helpers";
import { queryPersonalizedGlobalOccurrences } from "@/lib/global-calendar/personalization";
import { handleOperationError, requireHumanSession } from "@/lib/security/route-helper";
import type { EventRow } from "@/types/database";

export async function GET(request: Request): Promise<Response> {
  try {
    const auth = await requireHumanSession("export:ics", 30);
    if (!auth.ok) return auth.response;

    const { db, ctx } = auth.value;
    const includeGlobal =
      new URL(request.url).searchParams.get("include_global") === "true";

    const { data: events, error } = await db
      .from("events")
      .select("*")
      .eq("user_id", ctx.userId)
      .is("deleted_at", null)
      .order("start_at", { ascending: true });

    if (error) {
      return new Response(error.message, { status: 500 });
    }

    const mergedEvents: EventRow[] = [...(events ?? [])];
    if (includeGlobal) {
      const year = new Date().getUTCFullYear();
      const globalOccurrences = await queryPersonalizedGlobalOccurrences({
        userId: ctx.userId,
        startDate: `${year}-01-01`,
        endDate: `${year + 1}-12-31`,
        limit: 2000,
      }).catch(() => []);

      for (const ge of globalOccurrences) {
        mergedEvents.push({
          id: `global-${ge.instanceId}`,
          user_id: ctx.userId,
          category_id: null,
          task_id: null,
          title: `[${ge.sourceLocationLabel}] ${ge.canonicalName}`,
          description: ge.description ?? null,
          start_at: `${ge.startDate}T00:00:00Z`,
          end_at: `${ge.endDate}T23:59:59Z`,
          all_day: true,
          location:
            [ge.locality, ge.districtOrCounty, ge.stateOrProvince, ge.countryCode]
              .filter(Boolean)
              .join(", ") || null,
          color: null,
          notes: null,
          rrule: null,
          rrule_exceptions: null,
          timezone: "UTC",
          deleted_at: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          calendar_id: null,
          availability: "free",
          visibility: "public",
          meeting_link: null,
          organizer_email: null,
          source_provider: "local",
        });
      }
    }

    const icsContent = buildIcsFromEvents(mergedEvents);
    return new Response(icsContent, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="in-net-calendar-${new Date()
          .toISOString()
          .slice(0, 10)}.ics"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleOperationError(err, "Failed to export ICS file");
  }
}

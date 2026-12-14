import { buildIcsFromEvents } from "@/lib/interop/ics-helpers";
import { handleOperationError, requireHumanSession } from "@/lib/security/route-helper";

export async function GET(): Promise<Response> {
  try {
    const auth = await requireHumanSession("export:ics", 30);
    if (!auth.ok) return auth.response;

    const { db, ctx } = auth.value;
    const { data: events, error } = await db
      .from("events")
      .select("*")
      .eq("user_id", ctx.userId)
      .is("deleted_at", null)
      .order("start_at", { ascending: true });

    if (error) {
      return new Response(error.message, { status: 500 });
    }

    const icsContent = buildIcsFromEvents(events ?? []);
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

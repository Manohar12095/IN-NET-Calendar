import { handleOperationError, requireHumanSession } from "@/lib/security/route-helper";

export async function GET(): Promise<Response> {
  try {
    const auth = await requireHumanSession("export:json", 20);
    if (!auth.ok) return auth.response;

    const { db, ctx } = auth.value;
    const [
      { data: profile },
      { data: settings },
      { data: categories },
      { data: tasks },
      { data: events },
      { data: reminders },
      { data: savedFilters },
    ] = await Promise.all([
      db.from("profiles").select("*").eq("id", ctx.userId).maybeSingle(),
      db.from("settings").select("*").eq("user_id", ctx.userId).maybeSingle(),
      db.from("categories").select("*").eq("user_id", ctx.userId),
      db.from("tasks").select("*").eq("user_id", ctx.userId),
      db.from("events").select("*").eq("user_id", ctx.userId),
      db.from("reminders").select("*").eq("user_id", ctx.userId),
      db.from("saved_filters").select("*").eq("user_id", ctx.userId),
    ]);

    const exportPayload = {
      exportedAt: new Date().toISOString(),
      app: "IN NET Calendar",
      version: "1.0.0",
      profile,
      settings,
      categories: categories ?? [],
      tasks: tasks ?? [],
      events: events ?? [],
      reminders: reminders ?? [],
      savedFilters: savedFilters ?? [],
    };

    return new Response(JSON.stringify(exportPayload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="in-net-calendar-backup-${new Date()
          .toISOString()
          .slice(0, 10)}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleOperationError(err, "Failed to export JSON backup");
  }
}

// Supabase Edge Function: Nightly carry-forward (timezone-aware per user)
// Scheduled hourly via pg_cron; rolls incomplete tasks past user's local midnight
// forward by 1 day and increments carried_count.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req: Request) => {
  const authHeader = req.headers.get("Authorization");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";

  if (!serviceKey || authHeader !== `Bearer ${serviceKey}`) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  const { data: profiles } = await admin
    .from("profiles")
    .select("id, timezone");

  const now = new Date();
  let carriedTotal = 0;

  for (const profile of profiles ?? []) {
    const tz = profile.timezone || "UTC";
    const localParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hour12: false,
    }).formatToParts(now);

    const getPart = (type: string) =>
      localParts.find((p) => p.type === type)?.value ?? "";
    const localHour = Number(getPart("hour"));

    // Run carry-forward during the user's midnight hour (00:00 - 00:59 local)
    if (localHour !== 0) continue;

    const todayLocal = `${getPart("year")}-${getPart("month")}-${getPart("day")}`;
    // Compute exact UTC instant of local 00:00:00 in user's timezone
    const utcMidnightApprox = new Date(`${todayLocal}T00:00:00Z`);
    const localAtUtcMid = new Date(
      utcMidnightApprox.toLocaleString("en-US", { timeZone: tz })
    );
    const utcAtUtcMid = new Date(
      utcMidnightApprox.toLocaleString("en-US", { timeZone: "UTC" })
    );
    const offsetMs = localAtUtcMid.getTime() - utcAtUtcMid.getTime();
    const midnightApproxUtc = new Date(
      utcMidnightApprox.getTime() - offsetMs
    ).toISOString();

    const { data: overdueTasks } = await admin
      .from("tasks")
      .select("id, due_at, carried_count, lifecycle_history")
      .eq("user_id", profile.id)
      .is("deleted_at", null)
      .in("status", ["todo", "in_progress"])
      .not("due_at", "is", null)
      .lt("due_at", midnightApproxUtc);

    for (const task of overdueTasks ?? []) {
      const nextDue = new Date(
        new Date(task.due_at).getTime() + 24 * 60 * 60 * 1000
      ).toISOString();
      const history = Array.isArray(task.lifecycle_history)
        ? [...task.lifecycle_history]
        : [];
      history.push({ event: "carried_forward", at: now.toISOString() });

      await admin
        .from("tasks")
        .update({
          due_at: nextDue,
          carried_count: (task.carried_count ?? 0) + 1,
          lifecycle_history: history,
        })
        .eq("id", task.id);

      carriedTotal += 1;
    }
  }

  return new Response(
    JSON.stringify({ ok: true, carried: carriedTotal }),
    { headers: { "Content-Type": "application/json" } }
  );
});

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

  const partsAt = (date: Date, timeZone: string) => {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    const parts = formatter.formatToParts(date);
    const get = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? "0");
    return {
      year: get("year"),
      month: get("month"),
      day: get("day"),
      hour: get("hour"),
      minute: get("minute"),
      second: get("second"),
    };
  };

  const zonedWallTimeToUtc = (
    y: number,
    m: number,
    d: number,
    h: number,
    min: number,
    timeZone: string
  ): Date => {
    const guess = Date.UTC(y, m - 1, d, h, min, 0);
    const asLocal = partsAt(new Date(guess), timeZone);
    const localAsUtc = Date.UTC(
      asLocal.year,
      asLocal.month - 1,
      asLocal.day,
      asLocal.hour,
      asLocal.minute,
      asLocal.second
    );
    const offset = localAsUtc - guess;
    let result = guess - offset;
    // Re-check once in case the offset changed across a DST boundary.
    const check = partsAt(new Date(result), timeZone);
    const checkAsUtc = Date.UTC(
      check.year,
      check.month - 1,
      check.day,
      check.hour,
      check.minute,
      check.second
    );
    result -= checkAsUtc - result;
    return new Date(result);
  };

  for (const profile of profiles ?? []) {
    const tz = profile.timezone || "UTC";
    let local;
    try {
      local = partsAt(now, tz);
    } catch {
      local = partsAt(now, "UTC");
    }

    // Run carry-forward during the user's midnight hour (00:00 - 00:59 local)
    if (local.hour !== 0) continue;

    // Compute exact UTC instant of local 00:00:00 in user's timezone
    const safeTz = (() => {
      try {
        partsAt(now, tz);
        return tz;
      } catch {
        return "UTC";
      }
    })();
    const midnightApproxUtc = zonedWallTimeToUtc(
      local.year,
      local.month,
      local.day,
      0,
      0,
      safeTz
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

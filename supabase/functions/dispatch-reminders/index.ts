// Supabase Edge Function: 1-minute reminder dispatcher
// Invokes the Next.js /api/cron/reminders dispatcher or processes due rows directly.

Deno.serve(async (req: Request) => {
  const authHeader = req.headers.get("Authorization");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const appUrl = Deno.env.get("APP_BASE_URL") ?? "";
  const cronSecret = Deno.env.get("CRON_SECRET") ?? "";

  if (!serviceKey || authHeader !== `Bearer ${serviceKey}`) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!appUrl || !cronSecret) {
    return new Response(
      JSON.stringify({
        error: "Set APP_BASE_URL and CRON_SECRET in Edge Function secrets",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const res = await fetch(`${appUrl.replace(/\/$/, "")}/api/cron/reminders`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cronSecret}` },
  });

  const body = await res.text();
  return new Response(body, {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
});

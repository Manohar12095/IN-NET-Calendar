import { NextResponse } from "next/server";
import { syncExternalCalendarConnection } from "@/lib/calendar-sync/sync-runner";
import { safeEqual } from "@/lib/integrations/crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

function isAuthorizedCron(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) return false;
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  return token.length > 0 && safeEqual(token, cronSecret);
}

async function handleSyncCron(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const { data: conns } = await admin
    .from("external_calendar_connections")
    .select("id")
    .eq("status", "connected")
    .limit(50);

  let synced = 0;
  let failed = 0;
  for (const conn of conns ?? []) {
    try {
      await syncExternalCalendarConnection(conn.id);
      synced += 1;
    } catch {
      failed += 1;
    }
  }

  return NextResponse.json({ ok: true, synced, failed });
}

export async function GET(request: Request) {
  return handleSyncCron(request);
}

export async function POST(request: Request) {
  return handleSyncCron(request);
}

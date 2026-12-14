import { NextResponse } from "next/server";
import { dispatchDueReminders } from "@/lib/notifications/dispatcher";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await dispatchDueReminders();
  return NextResponse.json({ ok: true, ...result });
}

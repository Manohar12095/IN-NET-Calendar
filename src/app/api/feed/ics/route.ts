import crypto from "node:crypto";
import { buildIcsFromEvents } from "@/lib/interop/ics-helpers";
import { checkRateLimit } from "@/lib/security/distributed-rate-limit";
import { getClientIp, noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
} from "@/lib/security/route-helper";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request): Promise<Response> {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit(`feed:ics:${ip}`, 60, 60_000);
    if (!rate.allowed) {
      return new Response("Rate limit exceeded", { status: 429 });
    }

    const token = new URL(request.url).searchParams.get("token")?.trim();
    if (!token || token.length < 24) {
      return new Response("Missing or invalid feed token", { status: 401 });
    }

    const adminDb = createSupabaseAdminClient();
    const { data: settings } = await adminDb
      .from("settings")
      .select("user_id")
      .eq("ics_feed_token", token)
      .maybeSingle();

    if (!settings) {
      return new Response("Invalid feed token", { status: 404 });
    }

    const { data: events } = await adminDb
      .from("events")
      .select("*")
      .eq("user_id", settings.user_id)
      .is("deleted_at", null)
      .order("start_at", { ascending: true });

    const ics = buildIcsFromEvents(events ?? [], "IN NET Calendar (Live Feed)");
    return new Response(ics, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    return handleOperationError(err, "Failed to serve ICS subscription feed");
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireHumanJsonMutation(request, "feed:rotate", 20);
    if (!auth.ok) return auth.response;

    const { db, ctx } = auth.value;
    const newToken = `innet_ics_${crypto.randomBytes(20).toString("hex")}`;
    const { error } = await db
      .from("settings")
      .update({ ics_feed_token: newToken })
      .eq("user_id", ctx.userId);

    if (error) {
      return noStoreJson({ error: error.message }, { status: 500 });
    }

    const origin = new URL(request.url).origin;
    const feedUrl = `${origin}/api/feed/ics?token=${encodeURIComponent(newToken)}`;
    return noStoreJson({ token: newToken, feedUrl });
  } catch (err) {
    return handleOperationError(err, "Failed to generate ICS feed URL");
  }
}

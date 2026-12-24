import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/distributed-rate-limit";
import {
  getClientIp,
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";
import type { Json } from "@/types/database";

const visitSchema = z
  .object({
    sessionKey: z.string().trim().min(8).max(120),
    path: z.string().trim().min(1).max(300),
    eventType: z.string().trim().min(1).max(60).optional().default("page_view"),
    calendarView: z.string().trim().max(40).nullable().optional(),
    featureName: z.string().trim().max(80).nullable().optional(),
    referrer: z.string().trim().max(300).nullable().optional(),
    deviceCategory: z.string().trim().max(40).optional(),
    osName: z.string().trim().max(60).optional(),
    browserName: z.string().trim().max(60).optional(),
    isReturning: z.boolean().optional().default(false),
    durationDeltaSec: z.number().int().min(0).max(3600).optional().default(0),
    analyticsConsent: z.boolean(),
  })
  .strict();

export async function POST(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const ip = getClientIp(request);
  const rate = await checkRateLimit(`analytics:${ip}`, 60, 60_000);
  if (!rate.allowed) return noStoreJson({ ok: true, skipped: true });

  const bodyRes = await parseJsonBodyWithLimit(request, 8192);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = visitSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid analytics event" }, { status: 400 });
  }

  // Strictly obey consent-based analytics requirement
  if (!parsed.data.analyticsConsent) {
    return noStoreJson({ ok: true, consented: false });
  }

  let userId: string | null = null;
  try {
    const sb = await createSupabaseServerClient();
    const {
      data: { user },
    } = await sb.auth.getUser();
    userId = user?.id ?? null;
  } catch {
    // Public visitor
  }

  const admin = createSupabaseAdminClient();
  const country = request.headers.get("x-vercel-ip-country") ?? null;
  const region = request.headers.get("x-vercel-ip-country-region") ?? null;
  // Privacy minimisation: never persist city-level geolocation or full
  // third-party referrer URLs (which can contain search queries or tokens).
  const city: string | null = null;
  let safeReferrer: string | null = null;
  if (parsed.data.referrer) {
    try {
      const ref = new URL(parsed.data.referrer);
      if (ref.protocol === "http:" || ref.protocol === "https:") {
        safeReferrer = ref.origin;
      }
    } catch {
      safeReferrer = null;
    }
  }

  const { data: existing } = await admin
    .from("visitor_sessions")
    .select("id, page_views_count, duration_seconds")
    .eq("session_key", parsed.data.sessionKey)
    .maybeSingle();

  let sessionId = existing?.id;
  if (!existing) {
    const { data: created } = await admin
      .from("visitor_sessions")
      .insert({
        session_key: parsed.data.sessionKey,
        user_id: userId,
        is_returning: parsed.data.isReturning,
        entry_path: parsed.data.path,
        exit_path: parsed.data.path,
        traffic_source: safeReferrer ? "referral" : "direct",
        device_category: parsed.data.deviceCategory ?? "desktop",
        os_name: parsed.data.osName ?? null,
        browser_name: parsed.data.browserName ?? null,
        country,
        region,
        city,
        page_views_count: 1,
      })
      .select("id")
      .single();
    sessionId = created?.id;
  } else {
    await admin
      .from("visitor_sessions")
      .update({
        user_id: userId ?? undefined,
        exit_path: parsed.data.path,
        page_views_count: (existing.page_views_count ?? 1) + 1,
        duration_seconds:
          (existing.duration_seconds ?? 0) + (parsed.data.durationDeltaSec ?? 0),
        last_seen_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
  }

  await admin.from("visitor_events").insert({
    session_id: sessionId ?? null,
    user_id: userId,
    path: parsed.data.path,
    event_type: parsed.data.eventType,
    calendar_view: parsed.data.calendarView ?? null,
    feature_name: parsed.data.featureName ?? null,
    referrer: safeReferrer,
    metadata: {} as Json,
  });

  return noStoreJson({ ok: true, consented: true });
}

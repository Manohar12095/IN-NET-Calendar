import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sha256Hex } from "@/lib/integrations/crypto";
import { LEGAL_VERSION } from "@/lib/commercial/legal";
import { checkRateLimit } from "@/lib/security/distributed-rate-limit";
import {
  getClientIp,
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";

const consentSchema = z
  .object({
    analytics: z.boolean(),
    sessionKey: z.string().trim().min(8).max(120).optional(),
    policyVersion: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    source: z.string().trim().max(60).optional(),
  })
  .strict();

export async function POST(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const ip = getClientIp(request);
  const rate = await checkRateLimit(`consent:${ip}`, 30, 60_000);
  if (!rate.allowed) {
    return noStoreJson(
      { error: "Too many consent updates. Please try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  const bodyRes = await parseJsonBodyWithLimit(request, 4096);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = consentSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Invalid consent payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  let userId: string | null = null;
  try {
    const sb = await createSupabaseServerClient();
    const {
      data: { user },
    } = await sb.auth.getUser();
    userId = user?.id ?? null;
  } catch {
    // Anonymous public visitor consent is allowed.
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("consent_records").insert({
    user_id: userId,
    session_key: parsed.data.sessionKey ?? null,
    consent_type: "cookies_optional",
    granted: parsed.data.analytics,
    purpose: `Optional visitor analytics consent${
      parsed.data.source ? ` (${parsed.data.source})` : ""
    }`,
    policy_version: parsed.data.policyVersion ?? LEGAL_VERSION,
    ip: sha256Hex(ip).slice(0, 32),
  });

  if (error) {
    console.error("Failed to record cookie consent:", error);
    return noStoreJson(
      { error: "Unable to record consent right now." },
      { status: 500 }
    );
  }

  return noStoreJson({ ok: true }, { status: 201 });
}

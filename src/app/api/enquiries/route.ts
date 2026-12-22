import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sha256Hex } from "@/lib/integrations/crypto";
import {
  checkSlidingWindowRateLimit,
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";

const enquirySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(180),
    subject: z.string().trim().min(2).max(200),
    message: z.string().trim().min(5).max(5000),
    source_page: z.string().trim().max(200).optional(),
    honeypot: z.string().max(100).optional(),
  })
  .strict();

function computeSpamScore(subject: string, message: string, honeypot?: string): number {
  if (honeypot && honeypot.trim().length > 0) return 100;
  let score = 0;
  const combined = `${subject} ${message}`.toLowerCase();
  const linkCount = (combined.match(/https?:\/\//g) ?? []).length;
  if (linkCount >= 3) score += 45;
  for (const term of ["viagra", "casino", "crypto giveaway", "loan offer", "seo backlinks"]) {
    if (combined.includes(term)) score += 40;
  }
  return Math.min(score, 100);
}

export async function POST(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rate = checkSlidingWindowRateLimit(`enquiry:${ip}`, 6, 60_000);
  if (!rate.allowed) {
    return noStoreJson(
      { error: "Too many submissions. Please try again in a minute." },
      { status: 429 }
    );
  }

  const bodyRes = await parseJsonBodyWithLimit(request, 16_384);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = enquirySchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Please complete all required fields.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const spamScore = computeSpamScore(input.subject, input.message, input.honeypot);

  let userId: string | null = null;
  try {
    const sb = await createSupabaseServerClient();
    const {
      data: { user },
    } = await sb.auth.getUser();
    userId = user?.id ?? null;
  } catch {
    // Public anonymous submission allowed
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("enquiries")
    .insert({
      user_id: userId,
      name: input.name,
      email: input.email,
      subject: input.subject,
      message: input.message,
      status: spamScore >= 60 ? "spam" : "new",
      spam_score: spamScore,
      source_page: input.source_page ?? "/contact",
      ip_hash: sha256Hex(ip),
    })
    .select("id, status, created_at")
    .single();

  if (error) {
    return noStoreJson({ error: "Unable to submit enquiry right now." }, { status: 500 });
  }

  return noStoreJson(
    {
      ok: true,
      id: data.id,
      message: "Thank you. Your enquiry has been received by IN NET CREATIONS.",
    },
    { status: 201 }
  );
}

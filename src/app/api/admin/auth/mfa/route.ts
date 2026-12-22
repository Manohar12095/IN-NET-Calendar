import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_SESSION_COOKIE,
  verifyAdminMfaChallenge,
} from "@/lib/admin/auth";
import {
  checkSlidingWindowRateLimit,
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";

const mfaSchema = z
  .object({
    challengeToken: z.string().min(10).max(500),
    code: z.string().trim().min(6).max(20),
  })
  .strict();

export async function POST(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rate = checkSlidingWindowRateLimit(`admin-mfa:${ip}`, 15, 60_000);
  if (!rate.allowed) {
    return noStoreJson(
      { error: "Too many MFA attempts. Wait before trying again." },
      { status: 429 }
    );
  }

  const bodyRes = await parseJsonBodyWithLimit(request, 4096);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = mfaSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Enter a valid 6-digit MFA or recovery code." }, { status: 400 });
  }

  const result = await verifyAdminMfaChallenge({
    challengeToken: parsed.data.challengeToken,
    code: parsed.data.code,
    ip,
    userAgent: request.headers.get("user-agent"),
  });

  if (result.status !== "authenticated") {
    return noStoreJson({ error: result.message }, { status: 401 });
  }

  const res = NextResponse.json(
    {
      status: "authenticated",
      admin: {
        id: result.admin.adminUserId,
        loginId: result.admin.loginId,
        displayName: result.admin.displayName,
        role: result.admin.role,
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );

  res.cookies.set(ADMIN_SESSION_COOKIE, result.cookieToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(result.expiresAt),
  });

  return res;
}

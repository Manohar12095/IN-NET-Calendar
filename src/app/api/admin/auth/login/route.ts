import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_SESSION_COOKIE,
  verifyAdminCredentials,
} from "@/lib/admin/auth";
import {
  checkSlidingWindowRateLimit,
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";

const loginSchema = z
  .object({
    loginId: z.string().trim().min(1).max(120),
    password: z.string().min(1).max(200),
  })
  .strict();

export async function POST(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rate = checkSlidingWindowRateLimit(`admin-login:${ip}`, 12, 60_000);
  if (!rate.allowed) {
    return noStoreJson(
      { error: "Too many login attempts. Please wait a minute." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  const bodyRes = await parseJsonBodyWithLimit(request, 4096);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = loginSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Administrator ID and password are required." },
      { status: 400 }
    );
  }

  const result = await verifyAdminCredentials({
    loginId: parsed.data.loginId,
    password: parsed.data.password,
    ip,
    userAgent: request.headers.get("user-agent"),
  });

  if (result.status === "mfa_required") {
    return noStoreJson({
      status: "mfa_required",
      challengeToken: result.challengeToken,
    });
  }

  if (result.status !== "authenticated") {
    const httpStatus =
      result.status === "locked"
        ? 423
        : result.status === "setup_required"
          ? 503
          : 401;
    return noStoreJson({ error: result.message }, { status: httpStatus });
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

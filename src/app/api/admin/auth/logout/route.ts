import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  getAdminSession,
  recordAdminAuditLog,
  revokeAdminSessionByCookie,
} from "@/lib/admin/auth";
import { verifySameOriginRequest } from "@/lib/security/request-guard";

export async function POST(request: Request) {
  const originCheck = verifySameOriginRequest(request);
  if (!originCheck.ok) return originCheck.response;

  const session = await getAdminSession();
  await revokeAdminSessionByCookie();
  if (session) {
    await recordAdminAuditLog({
      adminUserId: session.adminUserId,
      adminLoginId: session.loginId,
      action: "admin.logout",
      module: "auth",
      ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    });
  }

  const res = NextResponse.json(
    { ok: true },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
  res.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}

import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  buildTotpUri,
  encryptTotpSecret,
  generateMfaRecoveryCodes,
  generateTotpSecret,
  recordAdminAuditLog,
  requireAdminApiAccess,
  verifyTotpCode,
} from "@/lib/admin/auth";
import {
  getPortalConfig,
  invalidatePortalConfigCache,
} from "@/lib/admin/portal-config";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";
import type { Json } from "@/types/database";

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "security.manage",
  });
  if (!gate.ok) return gate.response;

  const admin = createSupabaseAdminClient();
  const [config, adminSessionsRes, userSessionsRes, suspiciousLoginsRes, myRowRes] =
    await Promise.all([
      getPortalConfig({ bypassCache: true }),
      admin
        .from("admin_sessions")
        .select("id, admin_user_id, mfa_verified, ip, user_agent, expires_at, revoked_at, created_at")
        .is("revoked_at", null)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(50),
      admin
        .from("user_device_sessions")
        .select("id, user_id, device_name, os_name, browser_name, ip, approx_location, last_active_at, revoked_at")
        .is("revoked_at", null)
        .order("last_active_at", { ascending: false })
        .limit(50),
      admin
        .from("user_login_history")
        .select("*")
        .or("suspicious.eq.true,success.eq.false")
        .order("created_at", { ascending: false })
        .limit(40),
      admin
        .from("admin_users")
        .select("id, login_id, mfa_enabled, failed_attempts, locked_until")
        .eq("id", gate.admin.adminUserId)
        .single(),
    ]);

  return noStoreJson({
    securityConfig: config.securityConfig,
    adminAccount: myRowRes.data ?? null,
    activeAdminSessions: adminSessionsRes.data ?? [],
    activeUserSessions: userSessionsRes.data ?? [],
    suspiciousOrFailedLogins: suspiciousLoginsRes.data ?? [],
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "security.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 16_384);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.discriminatedUnion("action", [
    z.object({ action: z.literal("begin_mfa_setup") }),
    z.object({
      action: z.literal("confirm_mfa_setup"),
      secret: z.string().min(16).max(128),
      code: z.string().trim().length(6),
    }),
    z.object({ action: z.literal("disable_mfa") }),
    z.object({
      action: z.literal("revoke_admin_session"),
      sessionId: z.string().uuid(),
    }),
    z.object({
      action: z.literal("revoke_user_session"),
      sessionId: z.string().uuid(),
    }),
  ]);

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid security action" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const data = parsed.data;

  if (data.action === "begin_mfa_setup") {
    const secret = generateTotpSecret();
    const otpauthUri = buildTotpUri({
      secret,
      loginId: gate.admin.loginId,
    });
    return noStoreJson({ secret, otpauthUri });
  }

  if (data.action === "confirm_mfa_setup") {
    if (!verifyTotpCode(data.secret, data.code)) {
      return noStoreJson({ error: "Authenticator code does not match secret" }, { status: 400 });
    }
    const recovery = generateMfaRecoveryCodes(8);
    const { error } = await admin
      .from("admin_users")
      .update({
        totp_secret_enc: encryptTotpSecret(data.secret),
        mfa_enabled: true,
        mfa_recovery_hashes: recovery.hashedCodes,
      })
      .eq("id", gate.admin.adminUserId);
    if (error) return noStoreJson({ error: error.message }, { status: 400 });

    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "admin.mfa.enabled",
      module: "security",
    });

    return noStoreJson({
      mfaEnabled: true,
      recoveryCodes: recovery.plaintextCodes,
    });
  }

  if (data.action === "disable_mfa") {
    await admin
      .from("admin_users")
      .update({
        totp_secret_enc: null,
        mfa_enabled: false,
        mfa_recovery_hashes: [],
      })
      .eq("id", gate.admin.adminUserId);

    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "admin.mfa.disabled",
      module: "security",
    });
    return noStoreJson({ mfaEnabled: false });
  }

  if (data.action === "revoke_admin_session") {
    await admin
      .from("admin_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", data.sessionId);

    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "admin.session.revoked",
      module: "security",
      targetId: data.sessionId,
    });
    return noStoreJson({ revoked: true });
  }

  await admin
    .from("user_device_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", data.sessionId);

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "user.session.revoked",
    module: "security",
    targetId: data.sessionId,
  });
  return noStoreJson({ revoked: true });
}

export async function PATCH(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "security.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 16_384);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z
    .object({
      minPasswordLength: z.number().int().min(6).max(64).optional(),
      requireUppercase: z.boolean().optional(),
      requireNumber: z.boolean().optional(),
      requireAdminMfa: z.boolean().optional(),
      sessionDurationHours: z.number().int().min(1).max(720).optional(),
      allowPublicSignup: z.boolean().optional(),
      allowGoogleAuth: z.boolean().optional(),
      allowAgentAccess: z.boolean().optional(),
      apiRateLimitPerMin: z.number().int().min(10).max(10000).optional(),
      uploadMaxBytes: z.number().int().min(65536).max(104_857_600).optional(),
      userStorageQuotaBytes: z.number().int().min(1_048_576).max(10_737_418_240).optional(),
      allowedMimeTypes: z.array(z.string().trim().min(3).max(120)).max(30).optional(),
    })
    .strict();

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid security policy configuration" }, { status: 400 });
  }

  const current = await getPortalConfig({ bypassCache: true });
  const nextSecurity = { ...current.securityConfig, ...parsed.data };

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("system_settings")
    .update({ security_config: nextSecurity as unknown as Json })
    .eq("key", "default");
  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  invalidatePortalConfigCache();
  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "security.policy.update",
    module: "security",
    after: parsed.data,
  });

  return noStoreJson({ securityConfig: nextSecurity });
}

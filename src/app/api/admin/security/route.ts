import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  buildTotpUri,
  createMfaSetupToken,
  encryptTotpSecret,
  generateMfaRecoveryCodes,
  generateTotpSecret,
  recordAdminAuditLog,
  requireAdminApiAccess,
  verifyAdminCurrentPassword,
  verifyMfaSetupToken,
  verifyTotpCode,
} from "@/lib/admin/auth";
import { hasPermission, ROLE_RANK } from "@/lib/admin/permissions";
import {
  getPortalConfig,
  invalidatePortalConfigCache,
} from "@/lib/admin/portal-config";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";
import type { AdminRoleType, Json } from "@/types/database";

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    allowMfaSetupPending: true,
  });
  if (!gate.ok) return gate.response;

  const admin = createSupabaseAdminClient();
  const canManageSecurity = hasPermission(
    gate.admin.role,
    gate.admin.permissions,
    "security.manage"
  );

  const myRowRes = await admin
    .from("admin_users")
    .select("id, login_id, mfa_enabled, failed_attempts, locked_until")
    .eq("id", gate.admin.adminUserId)
    .maybeSingle();

  if (!canManageSecurity) {
    return noStoreJson({
      canManageSecurity: false,
      securityConfig: null,
      adminAccount: myRowRes.data ?? null,
      activeAdminSessions: [],
      activeUserSessions: [],
      suspiciousOrFailedLogins: [],
    });
  }

  const [config, adminSessionsRes, userSessionsRes, suspiciousLoginsRes] =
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
    ]);

  return noStoreJson({
    canManageSecurity: true,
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
    allowMfaSetupPending: true,
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 16_384);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.discriminatedUnion("action", [
    z.object({
      action: z.literal("begin_mfa_setup"),
      password: z.string().min(1).max(200),
    }),
    z.object({
      action: z.literal("confirm_mfa_setup"),
      setupToken: z.string().min(20).max(4000),
      code: z.string().trim().length(6),
    }),
    z.object({
      action: z.literal("disable_mfa"),
      password: z.string().min(1).max(200),
    }),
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
  const canManageSecurity = hasPermission(
    gate.admin.role,
    gate.admin.permissions,
    "security.manage"
  );

  if (data.action === "begin_mfa_setup") {
    if (gate.admin.mfaEnabled) {
      return noStoreJson(
        { error: "Two-factor authentication is already enabled on this account." },
        { status: 400 }
      );
    }
    const passwordOk = await verifyAdminCurrentPassword(
      gate.admin.adminUserId,
      data.password
    );
    if (!passwordOk) {
      await recordAdminAuditLog({
        adminUserId: gate.admin.adminUserId,
        adminLoginId: gate.admin.loginId,
        action: "admin.mfa.setup_reauth_failed",
        module: "security",
      });
      return noStoreJson(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }
    const secret = generateTotpSecret();
    const otpauthUri = buildTotpUri({
      secret,
      loginId: gate.admin.loginId,
    });
    const setupToken = createMfaSetupToken({
      adminUserId: gate.admin.adminUserId,
      secret,
    });
    return noStoreJson({ secret, otpauthUri, setupToken });
  }

  if (data.action === "confirm_mfa_setup") {
    if (gate.admin.mfaEnabled) {
      return noStoreJson(
        { error: "Two-factor authentication is already enabled on this account." },
        { status: 400 }
      );
    }
    const verified = verifyMfaSetupToken(
      data.setupToken,
      gate.admin.adminUserId
    );
    if (!verified) {
      return noStoreJson(
        { error: "MFA setup session expired or invalid. Restart setup." },
        { status: 400 }
      );
    }
    if (!verifyTotpCode(verified.secret, data.code)) {
      return noStoreJson(
        { error: "Authenticator code does not match secret" },
        { status: 400 }
      );
    }
    const recovery = generateMfaRecoveryCodes(8);
    const { error } = await admin
      .from("admin_users")
      .update({
        totp_secret_enc: encryptTotpSecret(verified.secret),
        mfa_enabled: true,
        mfa_recovery_hashes: recovery.hashedCodes,
        failed_attempts: 0,
        locked_until: null,
      })
      .eq("id", gate.admin.adminUserId);
    if (error) {
      return noStoreJson(
        { error: "Unable to save MFA configuration. Please try again." },
        { status: 500 }
      );
    }

    // This session just proved possession of the new authenticator secret.
    const { error: sessionVerifyError } = await admin
      .from("admin_sessions")
      .update({ mfa_verified: true })
      .eq("id", gate.admin.sessionId)
      .eq("admin_user_id", gate.admin.adminUserId);
    if (sessionVerifyError) {
      return noStoreJson(
        {
          error:
            "MFA was enabled, but this session could not be marked verified. Sign in again with 2FA.",
        },
        { status: 500 }
      );
    }

    // Revoke every other admin session for this account (including pending
    // challenges) so other devices must re-authenticate with MFA.
    await admin
      .from("admin_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("admin_user_id", gate.admin.adminUserId)
      .is("revoked_at", null)
      .neq("id", gate.admin.sessionId);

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
    const cfg = await getPortalConfig({ bypassCache: true });
    if (cfg.securityConfig.requireAdminMfa) {
      return noStoreJson(
        {
          error:
            "MFA is required by security policy and cannot be disabled on your account.",
        },
        { status: 400 }
      );
    }
    const passwordOk = await verifyAdminCurrentPassword(
      gate.admin.adminUserId,
      data.password
    );
    if (!passwordOk) {
      await recordAdminAuditLog({
        adminUserId: gate.admin.adminUserId,
        adminLoginId: gate.admin.loginId,
        action: "admin.mfa.disable_reauth_failed",
        module: "security",
      });
      return noStoreJson(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }
    const { error } = await admin
      .from("admin_users")
      .update({
        totp_secret_enc: null,
        mfa_enabled: false,
        mfa_recovery_hashes: [],
      })
      .eq("id", gate.admin.adminUserId);
    if (error) {
      return noStoreJson(
        { error: "Unable to disable MFA. Please try again." },
        { status: 500 }
      );
    }

    await admin
      .from("admin_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("admin_user_id", gate.admin.adminUserId)
      .is("revoked_at", null)
      .neq("id", gate.admin.sessionId);

    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "admin.mfa.disabled",
      module: "security",
    });
    return noStoreJson({ mfaEnabled: false });
  }

  if (!canManageSecurity) {
    return noStoreJson(
      { error: "Forbidden: requires permission 'security.manage'" },
      { status: 403 }
    );
  }

  if (data.action === "revoke_admin_session") {
    const { data: target, error: targetError } = await admin
      .from("admin_sessions")
      .select("id, admin_user_id")
      .eq("id", data.sessionId)
      .maybeSingle();
    if (targetError) {
      return noStoreJson(
        { error: "Unable to load admin session." },
        { status: 500 }
      );
    }
    if (!target) {
      return noStoreJson({ error: "Session not found" }, { status: 404 });
    }
    const { data: targetUser, error: targetUserError } = await admin
      .from("admin_users")
      .select("id, role, login_id")
      .eq("id", target.admin_user_id)
      .maybeSingle();
    if (targetUserError) {
      return noStoreJson(
        { error: "Unable to load target administrator." },
        { status: 500 }
      );
    }
    if (targetUser) {
      const actorRank = ROLE_RANK[gate.admin.role];
      const targetRank = ROLE_RANK[targetUser.role as AdminRoleType] ?? 0;
      if (targetRank > actorRank) {
        return noStoreJson(
          { error: "Cannot revoke a session for a higher-ranked administrator." },
          { status: 403 }
        );
      }
    }

    const { error } = await admin
      .from("admin_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", data.sessionId);
    if (error) {
      return noStoreJson(
        { error: "Unable to revoke admin session." },
        { status: 500 }
      );
    }

    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "admin.session.revoked",
      module: "security",
      targetType: "admin_session",
      targetId: data.sessionId,
      after: { target_admin_login_id: targetUser?.login_id ?? null },
    });
    return noStoreJson({ revoked: true });
  }

  const { error: revokeUserError } = await admin
    .from("user_device_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", data.sessionId);
  if (revokeUserError) {
    return noStoreJson(
      { error: "Unable to revoke user session." },
      { status: 500 }
    );
  }

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "user.session.revoked",
    module: "security",
    targetType: "user_device_session",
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

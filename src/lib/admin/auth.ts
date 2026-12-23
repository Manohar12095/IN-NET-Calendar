import crypto from "node:crypto";
import { cookies } from "next/headers";
import { verify as verifyArgon2, hash as hashArgon2 } from "@node-rs/argon2";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  decryptJson,
  encryptJson,
  safeEqual,
  sha256Hex,
} from "@/lib/integrations/crypto";
import { noStoreJson, verifySameOriginMutation, verifySameOriginRequest } from "@/lib/security/request-guard";
import { getPortalConfig } from "@/lib/admin/portal-config";
import {
  hasPermission,
  type AdminPermission,
} from "@/lib/admin/permissions";
import type { AdminRoleType, AdminUserRow, Json } from "@/types/database";

export const ADMIN_SESSION_COOKIE = "innet_admin_session";
const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_MINUTES = 15;
const MFA_CHALLENGE_TTL_MS = 10 * 60 * 1000;

export interface AdminSessionContext {
  sessionId: string;
  adminUserId: string;
  loginId: string;
  displayName: string;
  email: string | null;
  role: AdminRoleType;
  mfaEnabled: boolean;
  mfaVerified: boolean;
  permissions: string[];
  sidebarVisibility: Record<string, boolean>;
}

function getSigningSecret(): Buffer {
  const base =
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.INTEGRATION_ENCRYPTION_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!base) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("ADMIN_SESSION_SECRET is not configured");
    }
    return crypto
      .createHash("sha256")
      .update("innet-admin-session-hmac:dev-only-admin-session-secret")
      .digest();
  }
  return crypto
    .createHash("sha256")
    .update(`innet-admin-session-hmac:${base}`)
    .digest();
}

function signValue(payload: string): string {
  const mac = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload, "utf8")
    .digest("base64url");
  return `${payload}.${mac}`;
}

function verifySignedValue(token: string | undefined): string | null {
  if (!token) return null;
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;
  const payload = token.slice(0, idx);
  const expected = signValue(payload);
  return safeEqual(token, expected) ? payload : null;
}

export function createMfaSetupToken(params: {
  adminUserId: string;
  secret: string;
}): string {
  const payload = Buffer.from(
    JSON.stringify({
      kind: "mfa_setup",
      id: params.adminUserId,
      secret: params.secret,
      exp: Date.now() + MFA_CHALLENGE_TTL_MS,
    }),
    "utf8"
  ).toString("base64url");
  return signValue(payload);
}

export function verifyMfaSetupToken(
  token: string,
  adminUserId: string
): { secret: string } | null {
  const payload = verifySignedValue(token);
  if (!payload) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as {
      kind?: string;
      id?: string;
      secret?: string;
      exp?: number;
    };
    if (
      parsed.kind !== "mfa_setup" ||
      parsed.id !== adminUserId ||
      typeof parsed.secret !== "string" ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return { secret: parsed.secret };
  } catch {
    return null;
  }
}

export async function hashAdminPasswordAppLevel(password: string): Promise<string> {
  return hashArgon2(password, {
    algorithm: 2,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });
}

async function verifyPasswordAgainstRow(
  row: Pick<AdminUserRow, "login_id" | "password_hash">,
  plainPassword: string
): Promise<boolean> {
  if (!row.password_hash) return false;
  if (row.password_hash.startsWith("$argon2")) {
    try {
      return await verifyArgon2(row.password_hash, plainPassword);
    } catch {
      return false;
    }
  }
  if (/^\$2[aby]\$/.test(row.password_hash)) {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("verify_admin_password", {
      p_login_id: row.login_id,
      p_plain_password: plainPassword,
    });
    if (error) return false;
    return data === true;
  }
  return false;
}

export async function verifyAdminCurrentPassword(
  adminUserId: string,
  plainPassword: string
): Promise<boolean> {
  if (!plainPassword) return false;
  const admin = createSupabaseAdminClient();
  const { data: row, error } = await admin
    .from("admin_users")
    .select("login_id, password_hash")
    .eq("id", adminUserId)
    .maybeSingle();
  if (error || !row) return false;
  return verifyPasswordAgainstRow(row, plainPassword);
}

// ---------- Pure Node.js RFC 6238 TOTP (Google Authenticator / Authy compatible) ----------
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function toBase32(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function fromBase32(str: string): Buffer {
  const cleaned = str.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpSecret(): string {
  return toBase32(crypto.randomBytes(20));
}

export function buildTotpUri(params: {
  secret: string;
  loginId: string;
  issuer?: string;
}): string {
  const issuer = encodeURIComponent(params.issuer ?? "IN NET Calendar Admin");
  const account = encodeURIComponent(params.loginId);
  return `otpauth://totp/${issuer}:${account}?secret=${params.secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
}

export function verifyTotpCode(secretBase32: string, code: string, windowSteps = 1): boolean {
  const sanitized = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(sanitized)) return false;
  const secret = fromBase32(secretBase32);
  if (secret.length === 0) return false;
  const nowStep = Math.floor(Date.now() / 1000 / 30);

  for (let delta = -windowSteps; delta <= windowSteps; delta += 1) {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(nowStep + delta));
    const hmac = crypto.createHmac("sha1", secret).update(counter).digest();
    const offset = hmac[hmac.length - 1]! & 0x0f;
    const binary =
      ((hmac[offset]! & 0x7f) << 24) |
      ((hmac[offset + 1]! & 0xff) << 16) |
      ((hmac[offset + 2]! & 0xff) << 8) |
      (hmac[offset + 3]! & 0xff);
    const otp = String(binary % 1_000_000).padStart(6, "0");
    if (safeEqual(otp, sanitized)) return true;
  }
  return false;
}

export function generateMfaRecoveryCodes(count = 8): {
  plaintextCodes: string[];
  hashedCodes: string[];
} {
  const plaintextCodes: string[] = [];
  const hashedCodes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const raw = crypto.randomBytes(5).toString("hex").toUpperCase();
    const formatted = `${raw.slice(0, 5)}-${raw.slice(5)}`;
    plaintextCodes.push(formatted);
    hashedCodes.push(sha256Hex(formatted));
  }
  return { plaintextCodes, hashedCodes };
}

export async function recordAdminAuditLog(params: {
  adminUserId?: string | null;
  adminLoginId: string;
  action: string;
  module: string;
  targetType?: string | null;
  targetId?: string | null;
  reason?: string | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
}): Promise<void> {
  try {
    const admin = createSupabaseAdminClient();
    await admin.from("admin_activity_logs").insert({
      admin_user_id: params.adminUserId ?? null,
      admin_login_id: params.adminLoginId,
      action: params.action,
      module: params.module,
      target_type: params.targetType ?? null,
      target_id: params.targetId ?? null,
      reason: params.reason ?? null,
      before: (params.before ?? null) as Json | null,
      after: (params.after ?? null) as Json | null,
      ip: params.ip ?? null,
    });
  } catch {
    // Audit logging should never crash request flow if table isn't initialized yet
  }
}

export async function verifyAdminCredentials(params: {
  loginId: string;
  password: string;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<
  | {
      status: "authenticated";
      cookieToken: string;
      expiresAt: string;
      admin: AdminSessionContext;
    }
  | {
      status: "mfa_required";
      challengeToken: string;
    }
  | {
      status: "invalid" | "locked" | "disabled" | "setup_required";
      message: string;
    }
> {
  const admin = createSupabaseAdminClient();
  const loginId = params.loginId.trim();

  const { data: userRow, error } = await admin
    .from("admin_users")
    .select("*")
    .eq("login_id", loginId)
    .maybeSingle();

  if (error) {
    return {
      status: "setup_required",
      message: "Admin database tables are not initialized. Run SQL migrations 0006–0011 first.",
    };
  }

  if (!userRow) {
    return { status: "invalid", message: "Invalid administrator ID or password." };
  }

  const valid = await verifyPasswordAgainstRow(userRow, params.password);
  if (!valid) {
    const lockExpired =
      userRow.locked_until &&
      new Date(userRow.locked_until).getTime() <= Date.now();
    const baseFailed = lockExpired ? 0 : (userRow.failed_attempts ?? 0);
    const nextFailed = baseFailed + 1;
    const lockedUntil =
      nextFailed >= LOCKOUT_THRESHOLD
        ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000).toISOString()
        : lockExpired
          ? null
          : userRow.locked_until;

    await admin
      .from("admin_users")
      .update({
        failed_attempts: nextFailed,
        locked_until: lockedUntil,
      })
      .eq("id", userRow.id);

    await recordAdminAuditLog({
      adminUserId: userRow.id,
      adminLoginId: userRow.login_id,
      action: "admin.login.failed",
      module: "auth",
      ip: params.ip,
      after: { failed_attempts: nextFailed, locked: Boolean(lockedUntil) },
    });

    return { status: "invalid", message: "Invalid administrator ID or password." };
  }

  // Only reveal account state after a valid password is presented, so
  // unauthenticated callers cannot enumerate administrator IDs.
  if (!userRow.is_active) {
    await recordAdminAuditLog({
      adminUserId: userRow.id,
      adminLoginId: userRow.login_id,
      action: "admin.login.disabled_attempt",
      module: "auth",
      ip: params.ip,
    });
    return { status: "invalid", message: "Invalid administrator ID or password." };
  }

  if (userRow.locked_until && new Date(userRow.locked_until).getTime() > Date.now()) {
    return {
      status: "locked",
      message: "Too many failed login attempts. Try again later.",
    };
  }

  if (userRow.mfa_enabled) {
    if (!userRow.totp_secret_enc) {
      return {
        status: "setup_required",
        message:
          "Multi-factor authentication is enabled for this account but is not configured correctly. Contact a superadministrator.",
      };
    }
    const rawSecret = crypto.randomBytes(32).toString("base64url");
    const tokenHash = sha256Hex(rawSecret);
    const expiresAt = new Date(
      Date.now() + MFA_CHALLENGE_TTL_MS
    ).toISOString();
    // Supersede any older pending MFA challenges for this account.
    await admin
      .from("admin_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("admin_user_id", userRow.id)
      .eq("mfa_verified", false)
      .is("revoked_at", null);
    const { error: challengeError } = await admin.from("admin_sessions").insert({
      admin_user_id: userRow.id,
      token_hash: tokenHash,
      mfa_verified: false,
      ip: params.ip ?? null,
      user_agent: params.userAgent?.slice(0, 300) ?? null,
      expires_at: expiresAt,
    });
    if (challengeError) {
      return {
        status: "setup_required",
        message: "Unable to start multi-factor verification. Please try again.",
      };
    }
    return {
      status: "mfa_required",
      challengeToken: signValue(rawSecret),
    };
  }

  const created = await issueAdminSession({
    userRow,
    mfaVerified: false,
    ip: params.ip,
    userAgent: params.userAgent,
  });
  if (!created) {
    return {
      status: "setup_required",
      message: "Unable to start your administrator session. Please try again.",
    };
  }
  return {
    status: "authenticated",
    ...created,
  };
}

export async function verifyAdminMfaChallenge(params: {
  challengeToken: string;
  code: string;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<
  | {
      status: "authenticated";
      cookieToken: string;
      expiresAt: string;
      admin: AdminSessionContext;
    }
  | { status: "invalid"; message: string }
> {
  const rawSecret = verifySignedValue(params.challengeToken);
  if (!rawSecret) {
    return { status: "invalid", message: "MFA challenge expired or invalid." };
  }

  const admin = createSupabaseAdminClient();
  const tokenHash = sha256Hex(rawSecret);
  const { data: session, error: sessionError } = await admin
    .from("admin_sessions")
    .select("id, admin_user_id, mfa_verified, expires_at, revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (sessionError) {
    return {
      status: "invalid",
      message: "Unable to verify MFA challenge. Sign in again.",
    };
  }
  if (
    !session ||
    session.revoked_at ||
    session.mfa_verified ||
    new Date(session.expires_at).getTime() <= Date.now()
  ) {
    return {
      status: "invalid",
      message: "MFA challenge expired or already used. Sign in again.",
    };
  }

  const { data: userRow, error: userError } = await admin
    .from("admin_users")
    .select("*")
    .eq("id", session.admin_user_id)
    .eq("is_active", true)
    .maybeSingle();

  if (userError || !userRow) {
    return {
      status: "invalid",
      message: "MFA is not configured for this account.",
    };
  }
  if (
    userRow.locked_until &&
    new Date(userRow.locked_until).getTime() > Date.now()
  ) {
    return {
      status: "invalid",
      message: "Too many failed attempts. Try again later.",
    };
  }
  if (!userRow.mfa_enabled || !userRow.totp_secret_enc) {
    return {
      status: "invalid",
      message: "MFA is not configured for this account.",
    };
  }

  let totpOk = false;
  try {
    const decrypted = decryptJson<{ secret: string }>(userRow.totp_secret_enc);
    totpOk = decrypted?.secret
      ? verifyTotpCode(decrypted.secret, params.code)
      : false;
  } catch {
    totpOk = false;
  }

  let recoveryUsed = false;
  if (!totpOk && Array.isArray(userRow.mfa_recovery_hashes)) {
    const codeHash = sha256Hex(params.code.trim().toUpperCase());
    const hashes = userRow.mfa_recovery_hashes as string[];
    const idx = hashes.findIndex((h) => safeEqual(h, codeHash));
    if (idx >= 0) {
      recoveryUsed = true;
      const remaining = hashes.filter((_, i) => i !== idx);
      const { error: recoveryError } = await admin
        .from("admin_users")
        .update({ mfa_recovery_hashes: remaining })
        .eq("id", userRow.id);
      if (recoveryError) {
        return {
          status: "invalid",
          message: "Unable to consume recovery code. Try again.",
        };
      }
    }
  }

  if (!totpOk && !recoveryUsed) {
    const baseFailed =
      userRow.locked_until &&
      new Date(userRow.locked_until).getTime() <= Date.now()
        ? 0
        : (userRow.failed_attempts ?? 0);
    const nextFailed = baseFailed + 1;
    const lockedUntil =
      nextFailed >= LOCKOUT_THRESHOLD
        ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000).toISOString()
        : null;
    await admin
      .from("admin_users")
      .update({
        failed_attempts: nextFailed,
        locked_until: lockedUntil,
      })
      .eq("id", userRow.id);
    if (lockedUntil) {
      await admin
        .from("admin_sessions")
        .update({ revoked_at: new Date().toISOString() })
        .eq("admin_user_id", userRow.id)
        .eq("mfa_verified", false)
        .is("revoked_at", null);
    }
    await recordAdminAuditLog({
      adminUserId: userRow.id,
      adminLoginId: userRow.login_id,
      action: "admin.login.mfa_failed",
      module: "auth",
      ip: params.ip,
      after: { failed_attempts: nextFailed, locked: Boolean(lockedUntil) },
    });
    return {
      status: "invalid",
      message: lockedUntil
        ? "Too many failed attempts. Try again later."
        : "Invalid verification or recovery code.",
    };
  }

  const cfg = await getPortalConfig();
  const durationHours = Math.min(
    Math.max(cfg.securityConfig.sessionDurationHours || 24, 1),
    720
  );
  const expiresAt = new Date(
    Date.now() + durationHours * 3_600_000
  ).toISOString();

  // Rotate the session secret at activation so the pending MFA challenge token
  // can never be replayed as an authenticated session cookie.
  const sessionRawSecret = crypto.randomBytes(32).toString("base64url");
  const { data: activated, error: activateError } = await admin
    .from("admin_sessions")
    .update({
      token_hash: sha256Hex(sessionRawSecret),
      mfa_verified: true,
      expires_at: expiresAt,
    })
    .eq("id", session.id)
    .eq("mfa_verified", false)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();
  if (activateError || !activated) {
    return {
      status: "invalid",
      message: "MFA challenge expired or already used. Sign in again.",
    };
  }

  // Revoke any other outstanding pending challenges for this account.
  await admin
    .from("admin_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("admin_user_id", userRow.id)
    .eq("mfa_verified", false)
    .is("revoked_at", null)
    .neq("id", session.id);

  const { error: resetError } = await admin
    .from("admin_users")
    .update({
      failed_attempts: 0,
      locked_until: null,
      last_login_at: new Date().toISOString(),
    })
    .eq("id", userRow.id);
  if (resetError) {
    return {
      status: "invalid",
      message: "Could not complete MFA verification. Sign in again.",
    };
  }

  const permissions = await loadRolePermissions(userRow.role);
  const sidebarVisibility =
    userRow.sidebar_visibility &&
    typeof userRow.sidebar_visibility === "object" &&
    !Array.isArray(userRow.sidebar_visibility)
      ? (userRow.sidebar_visibility as Record<string, boolean>)
      : {};

  await recordAdminAuditLog({
    adminUserId: userRow.id,
    adminLoginId: userRow.login_id,
    action: "admin.login.success",
    module: "auth",
    ip: params.ip,
    after: {
      mfa_verified: true,
      recovery_code_used: recoveryUsed,
      role: userRow.role,
    },
  });

  return {
    status: "authenticated",
    cookieToken: signValue(sessionRawSecret),
    expiresAt,
    admin: {
      sessionId: session.id,
      adminUserId: userRow.id,
      loginId: userRow.login_id,
      displayName: userRow.display_name,
      email: userRow.email,
      role: userRow.role,
      mfaEnabled: userRow.mfa_enabled,
      mfaVerified: true,
      permissions,
      sidebarVisibility,
    },
  };
}

async function loadRolePermissions(role: AdminRoleType): Promise<string[]> {
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("admin_role_permissions")
      .select("permission_key")
      .eq("role", role);
    if (error) return [];
    return (data ?? []).map((r) => r.permission_key);
  } catch {
    return [];
  }
}

async function issueAdminSession(params: {
  userRow: AdminUserRow;
  mfaVerified: boolean;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<{
  cookieToken: string;
  expiresAt: string;
  admin: AdminSessionContext;
} | null> {
  const admin = createSupabaseAdminClient();
  const cfg = await getPortalConfig();
  const durationHours = Math.min(
    Math.max(cfg.securityConfig.sessionDurationHours || 24, 1),
    720
  );
  const rawSecret = crypto.randomBytes(32).toString("base64url");
  const tokenHash = sha256Hex(rawSecret);
  const expiresAt = new Date(
    Date.now() + durationHours * 3_600_000
  ).toISOString();

  await admin
    .from("admin_users")
    .update({
      failed_attempts: 0,
      locked_until: null,
      last_login_at: new Date().toISOString(),
    })
    .eq("id", params.userRow.id);

  const { data: sessionRow, error: sessionError } = await admin
    .from("admin_sessions")
    .insert({
      admin_user_id: params.userRow.id,
      token_hash: tokenHash,
      mfa_verified: params.mfaVerified,
      ip: params.ip ?? null,
      user_agent: params.userAgent?.slice(0, 300) ?? null,
      expires_at: expiresAt,
    })
    .select("id")
    .single();

  if (sessionError || !sessionRow?.id) {
    return null;
  }

  const permissions = await loadRolePermissions(params.userRow.role);
  const cookieToken = signValue(rawSecret);

  await recordAdminAuditLog({
    adminUserId: params.userRow.id,
    adminLoginId: params.userRow.login_id,
    action: "admin.login.success",
    module: "auth",
    ip: params.ip,
    after: { mfa_verified: params.mfaVerified, role: params.userRow.role },
  });

  const sidebarVisibility =
    params.userRow.sidebar_visibility &&
    typeof params.userRow.sidebar_visibility === "object" &&
    !Array.isArray(params.userRow.sidebar_visibility)
      ? (params.userRow.sidebar_visibility as Record<string, boolean>)
      : {};

  return {
    cookieToken,
    expiresAt,
    admin: {
      sessionId: sessionRow.id,
      adminUserId: params.userRow.id,
      loginId: params.userRow.login_id,
      displayName: params.userRow.display_name,
      email: params.userRow.email,
      role: params.userRow.role,
      mfaEnabled: params.userRow.mfa_enabled,
      mfaVerified: params.mfaVerified,
      permissions,
      sidebarVisibility,
    },
  };
}

export async function getAdminSession(): Promise<AdminSessionContext | null> {
  try {
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    const rawSecret = verifySignedValue(rawCookie);
    if (!rawSecret) return null;

    const tokenHash = sha256Hex(rawSecret);
    const admin = createSupabaseAdminClient();
    const { data: session } = await admin
      .from("admin_sessions")
      .select("id, admin_user_id, mfa_verified, expires_at, revoked_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (
      !session ||
      session.revoked_at ||
      new Date(session.expires_at).getTime() <= Date.now()
    ) {
      return null;
    }

    const { data: user } = await admin
      .from("admin_users")
      .select(
        "id, login_id, display_name, email, role, is_active, mfa_enabled, totp_secret_enc, sidebar_visibility"
      )
      .eq("id", session.admin_user_id)
      .maybeSingle();

    if (!user || !user.is_active) return null;

    // Fail closed: MFA-enabled accounts require a session that completed TOTP,
    // and the TOTP secret must still exist. Pending challenge rows are never
    // treated as authenticated sessions.
    if (user.mfa_enabled && (!session.mfa_verified || !user.totp_secret_enc)) {
      return null;
    }

    const permissions = await loadRolePermissions(user.role);
    const sidebarVisibility =
      user.sidebar_visibility &&
      typeof user.sidebar_visibility === "object" &&
      !Array.isArray(user.sidebar_visibility)
        ? (user.sidebar_visibility as Record<string, boolean>)
        : {};

    return {
      sessionId: session.id,
      adminUserId: user.id,
      loginId: user.login_id,
      displayName: user.display_name,
      email: user.email,
      role: user.role,
      mfaEnabled: user.mfa_enabled,
      mfaVerified: session.mfa_verified,
      permissions,
      sidebarVisibility,
    };
  } catch {
    return null;
  }
}

export async function requireAdminApiAccess(params: {
  request: Request;
  permission?: AdminPermission;
  mutation?: boolean;
  expectJsonBody?: boolean;
  allowMfaSetupPending?: boolean;
}): Promise<
  | { ok: true; admin: AdminSessionContext }
  | { ok: false; response: Response }
> {
  if (params.mutation) {
    const check = params.expectJsonBody
      ? verifySameOriginMutation(params.request)
      : verifySameOriginRequest(params.request);
    if (!check.ok) return check;
  }

  const session = await getAdminSession();
  if (!session) {
    return {
      ok: false,
      response: noStoreJson(
        { error: "Administrator authentication required." },
        { status: 401 }
      ),
    };
  }

  if (
    params.permission &&
    !hasPermission(session.role, session.permissions, params.permission)
  ) {
    return {
      ok: false,
      response: noStoreJson(
        {
          error: `Forbidden: requires permission '${params.permission}'`,
        },
        { status: 403 }
      ),
    };
  }

  if (
    !params.allowMfaSetupPending &&
    (!session.mfaEnabled || !session.mfaVerified)
  ) {
    const cfg = await getPortalConfig();
    if (cfg.securityConfig.requireAdminMfa) {
      return {
        ok: false,
        response: noStoreJson(
          {
            error:
              "Multi-factor authentication enrollment is required before accessing this resource.",
            code: "MFA_SETUP_REQUIRED",
          },
          { status: 403 }
        ),
      };
    }
  }

  return { ok: true, admin: session };
}

export async function revokeAdminSessionByCookie(): Promise<void> {
  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  const rawSecret = verifySignedValue(rawCookie);
  if (!rawSecret) return;

  const admin = createSupabaseAdminClient();
  await admin
    .from("admin_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("token_hash", sha256Hex(rawSecret));
}

export function encryptTotpSecret(secret: string): string {
  return encryptJson({ secret });
}

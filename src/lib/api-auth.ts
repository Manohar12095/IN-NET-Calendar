import crypto from "node:crypto";
import { hash as argon2Hash, verify as argon2Verify } from "@node-rs/argon2";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import type { ActorContext, PlanningDb } from "@/lib/planning-operations";
import {
  checkSlidingWindowRateLimit,
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";

export type ApiScope = "read" | "create" | "update" | "complete" | "delete";

export interface AuthenticatedApiActor {
  adminDb: PlanningDb;
  ctx: ActorContext;
  apiKeyId: string;
  keyName: string;
  permissions: Record<ApiScope, boolean>;
  userId: string;
  startedAt: number;
}

const API_KEY_PREFIX_START = "innet_sk_";
const ACCESS_LINK_PREFIX = "innet_link_";

let cachedUpstashRatelimit: Ratelimit | null | undefined;

function getUpstashRatelimit(): Ratelimit | null {
  if (cachedUpstashRatelimit !== undefined) return cachedUpstashRatelimit;
  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.KV_REST_API_URL?.trim();
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.KV_REST_API_TOKEN?.trim();

  if (url && token) {
    try {
      cachedUpstashRatelimit = new Ratelimit({
        redis: new Redis({ url, token }),
        limiter: Ratelimit.slidingWindow(120, "1 m"),
        analytics: false,
        prefix: "innet_api_rl",
      });
      return cachedUpstashRatelimit;
    } catch {
      cachedUpstashRatelimit = null;
      return null;
    }
  }
  cachedUpstashRatelimit = null;
  return null;
}

export function extractKeyPrefix(rawKey: string): string | null {
  if (!rawKey.startsWith(API_KEY_PREFIX_START)) return null;
  const body = rawKey.slice(API_KEY_PREFIX_START.length);
  const parts = body.split("_");
  if (parts.length !== 2) return null;
  const [prefixHex, secretHex] = parts;
  if (!prefixHex || !secretHex || prefixHex.length < 8 || secretHex.length < 24) {
    return null;
  }
  return `${API_KEY_PREFIX_START}${prefixHex}`;
}

export async function mintApiKeyMaterial(): Promise<{
  rawKey: string;
  keyPrefix: string;
  keyHash: string;
}> {
  const prefixHex = crypto.randomBytes(6).toString("hex"); // 12 hex chars
  const secretHex = crypto.randomBytes(16).toString("hex"); // 32 hex chars
  const keyPrefix = `${API_KEY_PREFIX_START}${prefixHex}`;
  const rawKey = `${keyPrefix}_${secretHex}`;
  const keyHash = await argon2Hash(rawKey, {
    algorithm: 2, // Argon2id
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
  return { rawKey, keyPrefix, keyHash };
}

export async function verifyApiKeySecret(
  keyHash: string,
  rawKey: string
): Promise<boolean> {
  try {
    return await argon2Verify(keyHash, rawKey);
  } catch {
    return false;
  }
}

export function mintAccessLinkMaterial(): {
  rawToken: string;
  tokenHash: string;
} {
  const randomHex = crypto.randomBytes(24).toString("hex");
  const rawToken = `${ACCESS_LINK_PREFIX}${randomHex}`;
  const tokenHash = hashAccessLinkToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashAccessLinkToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

export function normalizePermissionMap(raw: unknown): Record<ApiScope, boolean> {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    read: typeof obj.read === "boolean" ? obj.read : true,
    create: Boolean(obj.create),
    update: Boolean(obj.update),
    complete: Boolean(obj.complete),
    delete: Boolean(obj.delete),
  };
}

export function hasPermissionScope(
  permissions: unknown,
  requiredScope: ApiScope
): boolean {
  const map = normalizePermissionMap(permissions);
  return map[requiredScope] === true;
}

export async function checkApiRateLimit(
  identifier: string
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const upstash = getUpstashRatelimit();
  if (upstash) {
    try {
      const res = await upstash.limit(identifier);
      if (!res.success) {
        const resetSec = Math.max(
          1,
          Math.ceil((res.reset - Date.now()) / 1000)
        );
        return { allowed: false, retryAfterSeconds: resetSec };
      }
      return { allowed: true, retryAfterSeconds: 0 };
    } catch {
      // Fall back to in-memory limiter if Upstash is temporarily unreachable
    }
  }
  const fallback = checkSlidingWindowRateLimit(`api:${identifier}`, 120, 60_000);
  return {
    allowed: fallback.allowed,
    retryAfterSeconds: fallback.retryAfterSeconds,
  };
}

export async function recordApiRequest(
  adminDb: PlanningDb,
  params: {
    apiKeyId?: string | null;
    userId?: string | null;
    method: string;
    path: string;
    statusCode: number;
    startedAt: number;
    ip?: string | null;
  }
): Promise<void> {
  if (!params.userId) return;
  try {
    await adminDb.from("api_requests").insert({
      api_key_id: params.apiKeyId ?? null,
      user_id: params.userId,
      method: params.method.toUpperCase().slice(0, 12),
      path: params.path.slice(0, 250),
      status_code: params.statusCode,
      ip: params.ip ?? null,
    });
  } catch {
    // Non-blocking audit log write
  }
}

export async function authenticateApiRequest(
  request: Request,
  requiredScope: ApiScope | null,
  options?: { actor?: "api_key" | "mcp" }
): Promise<
  | { ok: true; value: AuthenticatedApiActor }
  | { ok: false; response: Response }
> {
  const startedAt = Date.now();
  const authHeader = request.headers.get("authorization") ?? "";
  const urlPath = new URL(request.url).pathname;

  if (!authHeader.startsWith("Bearer ")) {
    return {
      ok: false,
      response: noStoreJson(
        {
          error: "Missing Bearer API key in Authorization header",
          code: "UNAUTHORIZED",
        },
        { status: 401 }
      ),
    };
  }

  const rawKey = authHeader.slice("Bearer ".length).trim();
  const keyPrefix = extractKeyPrefix(rawKey);
  if (!keyPrefix) {
    return {
      ok: false,
      response: noStoreJson(
        { error: "Malformed API key format", code: "UNAUTHORIZED" },
        { status: 401 }
      ),
    };
  }

  const adminDb = createSupabaseAdminClient();
  const { data: candidates, error } = await adminDb
    .from("api_keys")
    .select(
      "id, user_id, agent_account_id, name, key_hash, permissions, expires_at, revoked_at"
    )
    .eq("key_prefix", keyPrefix)
    .limit(5);

  if (error || !candidates || candidates.length === 0) {
    return {
      ok: false,
      response: noStoreJson(
        { error: "Invalid API key", code: "UNAUTHORIZED" },
        { status: 401 }
      ),
    };
  }

  let matchedKey: (typeof candidates)[number] | null = null;
  for (const candidate of candidates) {
    const valid = await verifyApiKeySecret(candidate.key_hash, rawKey);
    if (valid) {
      matchedKey = candidate;
      break;
    }
  }

  if (!matchedKey) {
    return {
      ok: false,
      response: noStoreJson(
        { error: "Invalid API key", code: "UNAUTHORIZED" },
        { status: 401 }
      ),
    };
  }

  if (matchedKey.revoked_at) {
    await recordApiRequest(adminDb, {
      apiKeyId: matchedKey.id,
      userId: matchedKey.user_id,
      method: request.method,
      path: urlPath,
      statusCode: 401,
      startedAt,
    });
    return {
      ok: false,
      response: noStoreJson(
        { error: "API key has been revoked", code: "KEY_REVOKED" },
        { status: 401 }
      ),
    };
  }

  if (
    matchedKey.expires_at &&
    new Date(matchedKey.expires_at).getTime() <= Date.now()
  ) {
    await recordApiRequest(adminDb, {
      apiKeyId: matchedKey.id,
      userId: matchedKey.user_id,
      method: request.method,
      path: urlPath,
      statusCode: 401,
      startedAt,
    });
    return {
      ok: false,
      response: noStoreJson(
        { error: "API key has expired", code: "KEY_EXPIRED" },
        { status: 401 }
      ),
    };
  }

  // Rule 11: Unlinked self-registered agents MUST always get 403 Forbidden
  if (!matchedKey.user_id) {
    await recordApiRequest(adminDb, {
      apiKeyId: matchedKey.id,
      userId: null,
      method: request.method,
      path: urlPath,
      statusCode: 403,
      startedAt,
    });
    return {
      ok: false,
      response: noStoreJson(
        {
          error:
            "This agent key is not linked to any human user account yet. Ask the user to approve your agent ID in Settings -> Developer & Agent Access.",
          code: "AGENT_UNLINKED",
        },
        { status: 403 }
      ),
    };
  }

  const rate = await checkApiRateLimit(matchedKey.id);
  if (!rate.allowed) {
    await recordApiRequest(adminDb, {
      apiKeyId: matchedKey.id,
      userId: matchedKey.user_id,
      method: request.method,
      path: urlPath,
      statusCode: 429,
      startedAt,
    });
    return {
      ok: false,
      response: noStoreJson(
        { error: "API rate limit exceeded", code: "RATE_LIMITED" },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      ),
    };
  }

  if (
    requiredScope !== null &&
    !hasPermissionScope(matchedKey.permissions, requiredScope)
  ) {
    await recordApiRequest(adminDb, {
      apiKeyId: matchedKey.id,
      userId: matchedKey.user_id,
      method: request.method,
      path: urlPath,
      statusCode: 403,
      startedAt,
    });
    return {
      ok: false,
      response: noStoreJson(
        {
          error: `Missing required permission scope: ${requiredScope}`,
          code: "FORBIDDEN_SCOPE",
        },
        { status: 403 }
      ),
    };
  }

  const [{ data: profile }] = await Promise.all([
    adminDb
      .from("profiles")
      .select("timezone")
      .eq("id", matchedKey.user_id)
      .maybeSingle(),
    adminDb
      .from("api_keys")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", matchedKey.id),
  ]);

  const permissions = normalizePermissionMap(matchedKey.permissions);
  const actor = options?.actor ?? "api_key";

  return {
    ok: true,
    value: {
      adminDb,
      ctx: {
        userId: matchedKey.user_id,
        actor,
        apiKeyId: matchedKey.id,
        timezone: profile?.timezone ?? "UTC",
      },
      apiKeyId: matchedKey.id,
      keyName: matchedKey.name,
      permissions,
      userId: matchedKey.user_id,
      startedAt,
    },
  };
}

export async function parseApiJsonBody(request: Request) {
  return parseJsonBodyWithLimit(request, 256 * 1024);
}

export async function runWithIdempotency(
  actor: AuthenticatedApiActor,
  request: Request,
  handler: () => Promise<{ status: number; body: Record<string, unknown> }>
): Promise<Response> {
  const urlPath = new URL(request.url).pathname;
  const scopedPath = `${request.method.toUpperCase()}:${urlPath}`;
  const rawIdemKey = request.headers.get("idempotency-key")?.trim();

  if (rawIdemKey && rawIdemKey.length <= 128) {
    const { data: existing } = await actor.adminDb
      .from("api_idempotency_keys")
      .select("response_status, response_body, created_at")
      .eq("user_id", actor.userId)
      .eq("idempotency_key", rawIdemKey)
      .eq("request_path", scopedPath)
      .maybeSingle();

    if (
      existing &&
      Date.now() - new Date(existing.created_at).getTime() < 24 * 3600_000
    ) {
      await recordApiRequest(actor.adminDb, {
        apiKeyId: actor.apiKeyId,
        userId: actor.userId,
        method: request.method,
        path: urlPath,
        statusCode: existing.response_status,
        startedAt: actor.startedAt,
      });
      return noStoreJson(
        existing.response_body as Record<string, unknown>,
        {
          status: existing.response_status,
          headers: { "X-Idempotent-Replay": "true" },
        }
      );
    }
  }

  const result = await handler();

  if (
    rawIdemKey &&
    rawIdemKey.length <= 128 &&
    result.status >= 200 &&
    result.status < 300
  ) {
    try {
      await actor.adminDb.from("api_idempotency_keys").upsert(
        {
          user_id: actor.userId,
          api_key_id: actor.apiKeyId,
          idempotency_key: rawIdemKey,
          request_path: scopedPath,
          response_status: result.status,
          response_body: result.body as unknown as Json,
        },
        { onConflict: "user_id,request_path,idempotency_key" }
      );
    } catch {
      // Non-blocking idempotency storage
    }
  }

  await recordApiRequest(actor.adminDb, {
    apiKeyId: actor.apiKeyId,
    userId: actor.userId,
    method: request.method,
    path: urlPath,
    statusCode: result.status,
    startedAt: actor.startedAt,
  });

  return noStoreJson(result.body, { status: result.status });
}

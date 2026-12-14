import { mintApiKeyMaterial, normalizePermissionMap } from "@/lib/api-auth";
import { createApiKeySchema } from "@/lib/schemas/agent";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";
import type { Json } from "@/types/database";

export async function GET(): Promise<Response> {
  try {
    const auth = await requireHumanSession("keys:read", 120);
    if (!auth.ok) return auth.response;

    const { db, ctx } = auth.value;
    const { data, error } = await db
      .from("api_keys")
      .select(
        "id, name, key_prefix, created_via, permissions, expires_at, last_used_at, revoked_at, created_at, agent_account_id"
      )
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false });

    if (error) {
      return noStoreJson({ error: error.message }, { status: 500 });
    }

    return noStoreJson({ keys: data ?? [] });
  } catch (err) {
    return handleOperationError(err, "Failed to list API keys");
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireHumanJsonMutation(request, "keys:create", 30);
    if (!auth.ok) return auth.response;

    const { db, ctx, body } = auth.value;
    const parsed = createApiKeySchema.parse(body);
    const permissions = normalizePermissionMap(
      parsed.permissions ?? {
        read: true,
        create: true,
        update: true,
        complete: true,
        delete: false,
      }
    );
    const { rawKey, keyPrefix, keyHash } = await mintApiKeyMaterial();
    const expiresAt = parsed.expires_in_days
      ? new Date(Date.now() + parsed.expires_in_days * 86400_000).toISOString()
      : null;

    const { data, error } = await db
      .from("api_keys")
      .insert({
        user_id: ctx.userId,
        name: parsed.name,
        key_prefix: keyPrefix,
        key_hash: keyHash,
        created_via: "manual",
        permissions: permissions as unknown as Json,
        expires_at: expiresAt,
      })
      .select(
        "id, name, key_prefix, created_via, permissions, expires_at, last_used_at, revoked_at, created_at"
      )
      .single();

    if (error || !data) {
      return noStoreJson(
        { error: error?.message ?? "Failed to create API key" },
        { status: 500 }
      );
    }

    return noStoreJson({ key: data, rawKey }, { status: 201 });
  } catch (err) {
    return handleOperationError(err, "Failed to create API key");
  }
}

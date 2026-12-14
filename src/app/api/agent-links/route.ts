import { mintAccessLinkMaterial, normalizePermissionMap } from "@/lib/api-auth";
import { createAccessLinkSchema } from "@/lib/schemas/agent";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";
import type { Json } from "@/types/database";

export async function GET(): Promise<Response> {
  try {
    const auth = await requireHumanSession("agent-links:read", 120);
    if (!auth.ok) return auth.response;

    const { db, ctx } = auth.value;
    const { data, error } = await db
      .from("agent_access_links")
      .select(
        "id, label, permissions, expires_at, redeemed_at, redeemed_by_agent_id, revoked_at, created_at"
      )
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) {
      return noStoreJson({ error: error.message }, { status: 500 });
    }

    return noStoreJson({ links: data ?? [] });
  } catch (err) {
    return handleOperationError(err, "Failed to list agent access links");
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireHumanJsonMutation(
      request,
      "agent-links:create",
      30
    );
    if (!auth.ok) return auth.response;

    const { db, ctx, body } = auth.value;
    const parsed = createAccessLinkSchema.parse(body);
    const permissions = normalizePermissionMap(parsed.permissions);
    const { rawToken, tokenHash } = mintAccessLinkMaterial();
    const expiresAt = new Date(
      Date.now() + parsed.expires_in_hours * 3600_000
    ).toISOString();

    const { data, error } = await db
      .from("agent_access_links")
      .insert({
        user_id: ctx.userId,
        token_hash: tokenHash,
        label: parsed.label ?? "Agent Access Link",
        permissions: permissions as unknown as Json,
        expires_at: expiresAt,
      })
      .select("id, label, permissions, expires_at, created_at")
      .single();

    if (error || !data) {
      return noStoreJson(
        { error: error?.message ?? "Failed to create access link" },
        { status: 500 }
      );
    }

    const origin = new URL(request.url).origin;
    const redeemUrl = `${origin}/login/agent/redeem?token=${encodeURIComponent(rawToken)}`;

    return noStoreJson(
      {
        link: data,
        rawToken,
        redeemUrl,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleOperationError(err, "Failed to generate agent access link");
  }
}

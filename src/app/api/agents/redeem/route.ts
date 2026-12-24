import {
  hashAccessLinkToken,
  mintApiKeyMaterial,
  normalizePermissionMap,
} from "@/lib/api-auth";
import { redeemAccessLinkSchema } from "@/lib/schemas/agent";
import { checkRateLimit } from "@/lib/security/distributed-rate-limit";
import {
  getClientIp,
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";
import { handleOperationError } from "@/lib/security/route-helper";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";

export async function POST(request: Request): Promise<Response> {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit(`agent:redeem:${ip}`, 20, 60_000);
    if (!rate.allowed) {
      return noStoreJson(
        { error: "Too many redemption attempts. Please wait." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const bodyRes = await parseJsonBodyWithLimit(request, 32 * 1024);
    if (!bodyRes.ok) return bodyRes.response;

    const parsed = redeemAccessLinkSchema.parse(bodyRes.data);
    let tokenValue = parsed.token;
    if (tokenValue.includes("token=")) {
      try {
        const u = new URL(tokenValue);
        tokenValue = u.searchParams.get("token") ?? tokenValue;
      } catch {
        // Not a full URL; use as raw token
      }
    }

    const tokenHash = hashAccessLinkToken(tokenValue);
    const adminDb = createSupabaseAdminClient();

    const { data: link } = await adminDb
      .from("agent_access_links")
      .select("id, user_id, permissions, label, expires_at, redeemed_at, revoked_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (!link) {
      return noStoreJson({ error: "Invalid access link token" }, { status: 404 });
    }
    if (link.revoked_at) {
      return noStoreJson({ error: "Access link was revoked" }, { status: 410 });
    }
    if (link.redeemed_at) {
      return noStoreJson(
        { error: "Access link was already redeemed" },
        { status: 410 }
      );
    }
    if (new Date(link.expires_at).getTime() <= Date.now()) {
      return noStoreJson({ error: "Access link has expired" }, { status: 410 });
    }

    const { data: agentAccount, error: acctErr } = await adminDb
      .from("agent_accounts")
      .insert({
        display_name: parsed.agent_name,
        description: parsed.agent_description ?? null,
        self_registered: false,
      })
      .select("id, display_name")
      .single();

    if (acctErr || !agentAccount) {
      return noStoreJson(
        { error: acctErr?.message ?? "Failed to register agent identity" },
        { status: 500 }
      );
    }

    // Single-use claim check with conditional update so concurrent races cannot double-redeem
    const nowIso = new Date().toISOString();
    const { data: claimedLink, error: claimErr } = await adminDb
      .from("agent_access_links")
      .update({
        redeemed_at: nowIso,
        redeemed_by_agent_id: agentAccount.id,
      })
      .eq("id", link.id)
      .is("redeemed_at", null)
      .is("revoked_at", null)
      .select("id")
      .maybeSingle();

    if (claimErr || !claimedLink) {
      return noStoreJson(
        { error: "Access link is no longer redeemable" },
        { status: 409 }
      );
    }

    const permissions = normalizePermissionMap(link.permissions);
    const { rawKey, keyPrefix, keyHash } = await mintApiKeyMaterial();

    const { data: mintedKey, error: keyErr } = await adminDb
      .from("api_keys")
      .insert({
        user_id: link.user_id,
        agent_account_id: agentAccount.id,
        name: `${parsed.agent_name} (${link.label ?? "Access Link"})`,
        key_prefix: keyPrefix,
        key_hash: keyHash,
        created_via: "agent_access_link",
        permissions: permissions as unknown as Json,
      })
      .select("id, name, key_prefix, permissions, created_at")
      .single();

    if (keyErr || !mintedKey) {
      return noStoreJson(
        { error: keyErr?.message ?? "Failed to mint API key" },
        { status: 500 }
      );
    }

    return noStoreJson(
      {
        agentAccountId: agentAccount.id,
        displayName: agentAccount.display_name,
        key: mintedKey,
        rawKey,
        linked: true,
        scopes: permissions,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleOperationError(err, "Failed to redeem access link");
  }
}

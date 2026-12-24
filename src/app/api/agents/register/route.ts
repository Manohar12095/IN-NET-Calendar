import { mintApiKeyMaterial } from "@/lib/api-auth";
import { selfRegisterAgentSchema } from "@/lib/schemas/agent";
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
    const rate = await checkRateLimit(`agent:register:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return noStoreJson(
        { error: "Too many agent registration attempts. Try again shortly." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const bodyRes = await parseJsonBodyWithLimit(request, 32 * 1024);
    if (!bodyRes.ok) return bodyRes.response;

    const parsed = selfRegisterAgentSchema.parse(bodyRes.data);
    const adminDb = createSupabaseAdminClient();

    const { data: agentAccount, error: acctErr } = await adminDb
      .from("agent_accounts")
      .insert({
        display_name: parsed.display_name,
        description: parsed.description ?? null,
        self_registered: true,
      })
      .select("id, display_name, created_at")
      .single();

    if (acctErr || !agentAccount) {
      return noStoreJson(
        { error: acctErr?.message ?? "Failed to create agent identity" },
        { status: 500 }
      );
    }

    // Create an unlinked API key (user_id = null). Every API/MCP call returns 403 until a human links it!
    const { rawKey, keyPrefix, keyHash } = await mintApiKeyMaterial();
    const { data: apiKey, error: keyErr } = await adminDb
      .from("api_keys")
      .insert({
        user_id: null,
        agent_account_id: agentAccount.id,
        name: `${parsed.display_name} (Unlinked)`,
        key_prefix: keyPrefix,
        key_hash: keyHash,
        created_via: "agent_self_register",
        permissions: {
          read: false,
          create: false,
          update: false,
          complete: false,
          delete: false,
        } as unknown as Json,
      })
      .select("id, key_prefix, created_at")
      .single();

    if (keyErr || !apiKey) {
      // Avoid leaving an orphan agent account when credential creation fails.
      await adminDb
        .from("agent_accounts")
        .delete()
        .eq("id", agentAccount.id);
      return noStoreJson(
        { error: keyErr?.message ?? "Failed to create unlinked credential" },
        { status: 500 }
      );
    }

    return noStoreJson(
      {
        agentAccountId: agentAccount.id,
        displayName: agentAccount.display_name,
        keyPrefix: apiKey.key_prefix,
        rawKey,
        linked: false,
        message:
          "Agent identity created with unlinked credential. Calls return 403 Forbidden until a human user links this Agent Account ID in Settings -> Developer & Agent Access.",
      },
      { status: 201 }
    );
  } catch (err) {
    return handleOperationError(err, "Agent self-registration failed");
  }
}

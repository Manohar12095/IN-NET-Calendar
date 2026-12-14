import { normalizePermissionMap } from "@/lib/api-auth";
import { linkAgentAccountSchema } from "@/lib/schemas/agent";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError, requireHumanJsonMutation } from "@/lib/security/route-helper";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireHumanJsonMutation(request, "agents:link", 30);
    if (!auth.ok) return auth.response;

    const { ctx, body } = auth.value;
    const parsed = linkAgentAccountSchema.parse(body);
    const adminDb = createSupabaseAdminClient();

    const { data: agentAccount } = await adminDb
      .from("agent_accounts")
      .select("id, display_name, description")
      .eq("id", parsed.agent_account_id)
      .maybeSingle();

    if (!agentAccount) {
      return noStoreJson({ error: "Agent Account ID not found" }, { status: 404 });
    }

    const permissions = normalizePermissionMap(parsed.permissions);
    const { data: updatedKeys, error: updateErr } = await adminDb
      .from("api_keys")
      .update({
        user_id: ctx.userId,
        name: agentAccount.display_name,
        permissions: permissions as unknown as Json,
      })
      .eq("agent_account_id", agentAccount.id)
      .is("user_id", null)
      .is("revoked_at", null)
      .select("id, name, key_prefix, permissions, created_at");

    if (updateErr) {
      return noStoreJson({ error: updateErr.message }, { status: 500 });
    }

    if (!updatedKeys || updatedKeys.length === 0) {
      return noStoreJson(
        { error: "No pending unlinked credential found for that Agent ID" },
        { status: 409 }
      );
    }

    return noStoreJson({
      linked: true,
      agentAccount,
      keys: updatedKeys,
      permissions,
    });
  } catch (err) {
    return handleOperationError(err, "Failed to link agent account");
  }
}

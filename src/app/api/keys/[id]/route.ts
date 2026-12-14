import { z } from "zod";
import { noStoreJson, verifySameOriginMutation } from "@/lib/security/request-guard";
import { handleOperationError, requireHumanSession } from "@/lib/security/route-helper";

const idSchema = z.string().uuid();

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const originCheck = verifySameOriginMutation(request);
    if (!originCheck.ok) return originCheck.response;

    const auth = await requireHumanSession("keys:revoke", 30);
    if (!auth.ok) return auth.response;

    const { db, ctx } = auth.value;
    const { id } = await context.params;
    const keyId = idSchema.parse(id);

    const { data, error } = await db
      .from("api_keys")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", keyId)
      .eq("user_id", ctx.userId)
      .select("id, revoked_at")
      .single();

    if (error || !data) {
      return noStoreJson({ error: "API key not found" }, { status: 404 });
    }

    return noStoreJson({ revoked: true, key: data });
  } catch (err) {
    return handleOperationError(err, "Failed to revoke API key");
  }
}

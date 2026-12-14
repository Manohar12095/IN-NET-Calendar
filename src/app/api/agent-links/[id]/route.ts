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

    const auth = await requireHumanSession("agent-links:revoke", 30);
    if (!auth.ok) return auth.response;

    const { db, ctx } = auth.value;
    const { id } = await context.params;
    const linkId = idSchema.parse(id);

    const { data, error } = await db
      .from("agent_access_links")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", linkId)
      .eq("user_id", ctx.userId)
      .select("id, revoked_at")
      .single();

    if (error || !data) {
      return noStoreJson({ error: "Access link not found" }, { status: 404 });
    }

    return noStoreJson({ revoked: true, link: data });
  } catch (err) {
    return handleOperationError(err, "Failed to revoke access link");
  }
}

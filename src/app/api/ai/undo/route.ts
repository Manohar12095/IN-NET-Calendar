import { z } from "zod";
import { undoAuditAction } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError, requireHumanJsonMutation } from "@/lib/security/route-helper";

const undoSchema = z.object({
  auditLogId: z.string().uuid(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireHumanJsonMutation(request, "ai:undo", 60);
    if (!auth.ok) return auth.response;

    const { db, ctx, body } = auth.value;
    const { auditLogId } = undoSchema.parse(body);
    const res = await undoAuditAction(db, ctx, auditLogId);
    return noStoreJson(res, { status: 200 });
  } catch (err) {
    return handleOperationError(err, "Failed to undo action");
  }
}

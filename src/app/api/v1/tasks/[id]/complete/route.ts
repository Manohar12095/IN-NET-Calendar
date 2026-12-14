import { z } from "zod";
import { authenticateApiRequest, recordApiRequest } from "@/lib/api-auth";
import { completeTask } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError } from "@/lib/security/route-helper";

const idSchema = z.string().uuid();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const auth = await authenticateApiRequest(request, "complete");
  if (!auth.ok) return auth.response;

  const path = new URL(request.url).pathname;
  try {
    const { id } = await context.params;
    const taskId = idSchema.parse(id);
    const result = await completeTask(
      auth.value.adminDb,
      auth.value.ctx,
      taskId
    );
    await recordApiRequest(auth.value.adminDb, {
      apiKeyId: auth.value.apiKeyId,
      userId: auth.value.userId,
      method: "POST",
      path,
      statusCode: 200,
      startedAt: auth.value.startedAt,
    });
    return noStoreJson({ task: result.task, auditLogId: result.auditLogId });
  } catch (err) {
    const res = handleOperationError(err, "Failed to complete task");
    await recordApiRequest(auth.value.adminDb, {
      apiKeyId: auth.value.apiKeyId,
      userId: auth.value.userId,
      method: "POST",
      path,
      statusCode: res.status,
      startedAt: auth.value.startedAt,
    });
    return res;
  }
}

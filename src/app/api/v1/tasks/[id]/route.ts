import { z } from "zod";
import {
  authenticateApiRequest,
  parseApiJsonBody,
  recordApiRequest,
} from "@/lib/api-auth";
import { deleteTask, updateTask } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError } from "@/lib/security/route-helper";

const idSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const auth = await authenticateApiRequest(request, "update");
  if (!auth.ok) return auth.response;

  const path = new URL(request.url).pathname;
  const bodyRes = await parseApiJsonBody(request);
  if (!bodyRes.ok) return bodyRes.response;

  try {
    const { id } = await context.params;
    const taskId = idSchema.parse(id);
    const result = await updateTask(
      auth.value.adminDb,
      auth.value.ctx,
      taskId,
      bodyRes.data
    );
    await recordApiRequest(auth.value.adminDb, {
      apiKeyId: auth.value.apiKeyId,
      userId: auth.value.userId,
      method: "PATCH",
      path,
      statusCode: 200,
      startedAt: auth.value.startedAt,
    });
    return noStoreJson({ task: result.task, auditLogId: result.auditLogId });
  } catch (err) {
    const res = handleOperationError(err, "Failed to update task");
    await recordApiRequest(auth.value.adminDb, {
      apiKeyId: auth.value.apiKeyId,
      userId: auth.value.userId,
      method: "PATCH",
      path,
      statusCode: res.status,
      startedAt: auth.value.startedAt,
    });
    return res;
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const auth = await authenticateApiRequest(request, "delete");
  if (!auth.ok) return auth.response;

  const path = new URL(request.url).pathname;
  try {
    const { id } = await context.params;
    const taskId = idSchema.parse(id);
    const result = await deleteTask(auth.value.adminDb, auth.value.ctx, taskId);
    await recordApiRequest(auth.value.adminDb, {
      apiKeyId: auth.value.apiKeyId,
      userId: auth.value.userId,
      method: "DELETE",
      path,
      statusCode: 200,
      startedAt: auth.value.startedAt,
    });
    return noStoreJson({ task: result.task, auditLogId: result.auditLogId });
  } catch (err) {
    const res = handleOperationError(err, "Failed to delete task");
    await recordApiRequest(auth.value.adminDb, {
      apiKeyId: auth.value.apiKeyId,
      userId: auth.value.userId,
      method: "DELETE",
      path,
      statusCode: res.status,
      startedAt: auth.value.startedAt,
    });
    return res;
  }
}

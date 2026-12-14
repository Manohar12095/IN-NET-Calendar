import { z } from "zod";
import {
  authenticateApiRequest,
  parseApiJsonBody,
  recordApiRequest,
} from "@/lib/api-auth";
import { deleteEvent, updateEvent } from "@/lib/planning-operations";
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
    const eventId = idSchema.parse(id);
    const result = await updateEvent(
      auth.value.adminDb,
      auth.value.ctx,
      eventId,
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
    return noStoreJson({ event: result.event, auditLogId: result.auditLogId });
  } catch (err) {
    const res = handleOperationError(err, "Failed to update event");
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

  const url = new URL(request.url);
  try {
    const { id } = await context.params;
    const eventId = idSchema.parse(id);
    const scope =
      url.searchParams.get("scope") === "occurrence" ? "occurrence" : "series";
    const occurrenceStartAt =
      url.searchParams.get("occurrence_start_at") ?? undefined;

    const result = await deleteEvent(auth.value.adminDb, auth.value.ctx, eventId, {
      scope,
      occurrenceStartAt,
    });
    await recordApiRequest(auth.value.adminDb, {
      apiKeyId: auth.value.apiKeyId,
      userId: auth.value.userId,
      method: "DELETE",
      path: url.pathname,
      statusCode: 200,
      startedAt: auth.value.startedAt,
    });
    return noStoreJson({ event: result.event, auditLogId: result.auditLogId });
  } catch (err) {
    const res = handleOperationError(err, "Failed to delete event");
    await recordApiRequest(auth.value.adminDb, {
      apiKeyId: auth.value.apiKeyId,
      userId: auth.value.userId,
      method: "DELETE",
      path: url.pathname,
      statusCode: res.status,
      startedAt: auth.value.startedAt,
    });
    return res;
  }
}

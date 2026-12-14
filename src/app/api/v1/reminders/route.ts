import {
  authenticateApiRequest,
  parseApiJsonBody,
  recordApiRequest,
  runWithIdempotency,
} from "@/lib/api-auth";
import { createReminder, getReminders } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError } from "@/lib/security/route-helper";
import type { ReminderRow } from "@/types/database";

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateApiRequest(request, "read");
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  try {
    const statusParam = url.searchParams.get("status") ?? undefined;
    const reminders = await getReminders(auth.value.adminDb, auth.value.ctx, {
      task_id: url.searchParams.get("task_id") ?? undefined,
      event_id: url.searchParams.get("event_id") ?? undefined,
      status: statusParam as ReminderRow["status"] | undefined,
    });
    await recordApiRequest(auth.value.adminDb, {
      apiKeyId: auth.value.apiKeyId,
      userId: auth.value.userId,
      method: "GET",
      path: url.pathname,
      statusCode: 200,
      startedAt: auth.value.startedAt,
    });
    return noStoreJson({ reminders });
  } catch (err) {
    const res = handleOperationError(err, "Failed to list reminders");
    await recordApiRequest(auth.value.adminDb, {
      apiKeyId: auth.value.apiKeyId,
      userId: auth.value.userId,
      method: "GET",
      path: url.pathname,
      statusCode: res.status,
      startedAt: auth.value.startedAt,
    });
    return res;
  }
}

export async function POST(request: Request): Promise<Response> {
  const auth = await authenticateApiRequest(request, "create");
  if (!auth.ok) return auth.response;

  const bodyRes = await parseApiJsonBody(request);
  if (!bodyRes.ok) return bodyRes.response;

  return runWithIdempotency(auth.value, request, async () => {
    try {
      const result = await createReminder(
        auth.value.adminDb,
        auth.value.ctx,
        bodyRes.data
      );
      return {
        status: 201,
        body: { reminder: result.reminder, auditLogId: result.auditLogId },
      };
    } catch (err) {
      const errRes = handleOperationError(err, "Failed to create reminder");
      const json = (await errRes.json()) as Record<string, unknown>;
      return { status: errRes.status, body: json };
    }
  });
}

import {
  authenticateApiRequest,
  parseApiJsonBody,
  recordApiRequest,
  runWithIdempotency,
} from "@/lib/api-auth";
import { createTask, getTasks } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError } from "@/lib/security/route-helper";

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateApiRequest(request, "read");
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  try {
    const todayOnly = url.searchParams.get("today_only") === "true";
    const smartListParam = url.searchParams.get("smart_list") ?? undefined;
    const query = {
      status: url.searchParams.get("status") ?? undefined,
      urgency: url.searchParams.get("urgency") ?? undefined,
      category_id: url.searchParams.get("category_id") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
      smart_list: smartListParam ?? (todayOnly ? "today" : undefined),
    };
    const tasks = await getTasks(auth.value.adminDb, auth.value.ctx, query);
    await recordApiRequest(auth.value.adminDb, {
      apiKeyId: auth.value.apiKeyId,
      userId: auth.value.userId,
      method: "GET",
      path: url.pathname,
      statusCode: 200,
      startedAt: auth.value.startedAt,
    });
    return noStoreJson({ tasks });
  } catch (err) {
    const res = handleOperationError(err, "Failed to list tasks");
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
      const result = await createTask(
        auth.value.adminDb,
        auth.value.ctx,
        bodyRes.data
      );
      return {
        status: 201,
        body: { task: result.task, auditLogId: result.auditLogId },
      };
    } catch (err) {
      const errRes = handleOperationError(err, "Failed to create task");
      const json = (await errRes.json()) as Record<string, unknown>;
      return { status: errRes.status, body: json };
    }
  });
}

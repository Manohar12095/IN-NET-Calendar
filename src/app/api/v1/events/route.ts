import {
  authenticateApiRequest,
  parseApiJsonBody,
  recordApiRequest,
  runWithIdempotency,
} from "@/lib/api-auth";
import { createEvent, getEvents } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError } from "@/lib/security/route-helper";

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateApiRequest(request, "read");
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  try {
    const events = await getEvents(auth.value.adminDb, auth.value.ctx, {
      range_start:
        url.searchParams.get("range_start") ??
        url.searchParams.get("start") ??
        new Date().toISOString(),
      range_end:
        url.searchParams.get("range_end") ??
        url.searchParams.get("end") ??
        new Date(Date.now() + 7 * 86400_000).toISOString(),
      category_id: url.searchParams.get("category_id") ?? undefined,
    });
    await recordApiRequest(auth.value.adminDb, {
      apiKeyId: auth.value.apiKeyId,
      userId: auth.value.userId,
      method: "GET",
      path: url.pathname,
      statusCode: 200,
      startedAt: auth.value.startedAt,
    });
    return noStoreJson({ events });
  } catch (err) {
    const res = handleOperationError(err, "Failed to list events");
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
      const result = await createEvent(
        auth.value.adminDb,
        auth.value.ctx,
        bodyRes.data
      );
      return {
        status: 201,
        body: { event: result.event, auditLogId: result.auditLogId },
      };
    } catch (err) {
      const errRes = handleOperationError(err, "Failed to create event");
      const json = (await errRes.json()) as Record<string, unknown>;
      return { status: errRes.status, body: json };
    }
  });
}

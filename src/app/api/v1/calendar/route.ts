import { authenticateApiRequest, recordApiRequest } from "@/lib/api-auth";
import { getCalendar } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError } from "@/lib/security/route-helper";

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateApiRequest(request, "read");
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  try {
    const payload = await getCalendar(auth.value.adminDb, auth.value.ctx, {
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
    return noStoreJson(payload as unknown as Record<string, unknown>);
  } catch (err) {
    const res = handleOperationError(err, "Failed to fetch calendar view");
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

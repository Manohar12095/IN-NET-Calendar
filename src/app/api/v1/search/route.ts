import { authenticateApiRequest, recordApiRequest } from "@/lib/api-auth";
import { search } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError } from "@/lib/security/route-helper";

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateApiRequest(request, "read");
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  try {
    const payload = await search(auth.value.adminDb, auth.value.ctx, {
      q: url.searchParams.get("q") ?? "",
      type: url.searchParams.get("type") ?? undefined,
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
    const res = handleOperationError(err, "Search failed");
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

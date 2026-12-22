import { authenticateApiRequest, recordApiRequest } from "@/lib/api-auth";
import { findFreeSlots } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateApiRequest(request, "read");
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const range_start =
    url.searchParams.get("range_start") ?? new Date().toISOString();
  const range_end =
    url.searchParams.get("range_end") ??
    new Date(Date.now() + 7 * 86_400_000).toISOString();
  const duration_minutes = Math.min(
    Math.max(Number(url.searchParams.get("duration_minutes") ?? 30), 10),
    480
  );

  const slots = await findFreeSlots(auth.value.adminDb, auth.value.ctx, {
    range_start,
    range_end,
    duration_minutes,
  });

  await recordApiRequest(auth.value.adminDb, {
    apiKeyId: auth.value.apiKeyId,
    userId: auth.value.userId,
    method: "GET",
    path: url.pathname,
    statusCode: 200,
    startedAt: auth.value.startedAt,
  });

  return noStoreJson({ slots });
}

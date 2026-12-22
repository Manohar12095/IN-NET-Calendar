import { authenticateApiRequest, recordApiRequest } from "@/lib/api-auth";
import { queryPersonalizedGlobalOccurrences } from "@/lib/global-calendar/personalization";
import { noStoreJson } from "@/lib/security/request-guard";

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateApiRequest(request, "read");
  if (!auth.ok) return auth.response;

  const today = new Date().toISOString().slice(0, 10);
  const nextMonth = new Date(Date.now() + 30 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  const recommendations = await queryPersonalizedGlobalOccurrences({
    userId: auth.value.userId,
    startDate: today,
    endDate: nextMonth,
    limit: 20,
  });

  await recordApiRequest(auth.value.adminDb, {
    apiKeyId: auth.value.apiKeyId,
    userId: auth.value.userId,
    method: "GET",
    path: new URL(request.url).pathname,
    statusCode: 200,
    startedAt: auth.value.startedAt,
  });

  return noStoreJson({ recommendations });
}

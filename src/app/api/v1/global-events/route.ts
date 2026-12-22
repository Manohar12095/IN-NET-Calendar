import { authenticateApiRequest, recordApiRequest } from "@/lib/api-auth";
import { queryPersonalizedGlobalOccurrences } from "@/lib/global-calendar/personalization";
import { noStoreJson } from "@/lib/security/request-guard";

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateApiRequest(request, "read");
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const start =
    url.searchParams.get("start")?.slice(0, 10) ??
    `${new Date().getUTCFullYear()}-01-01`;
  const end =
    url.searchParams.get("end")?.slice(0, 10) ??
    `${new Date().getUTCFullYear()}-12-31`;

  const occurrences = await queryPersonalizedGlobalOccurrences({
    userId: auth.value.userId,
    startDate: start,
    endDate: end,
    countryOverride: url.searchParams.get("country"),
    stateOverride: url.searchParams.get("state"),
    districtOverride: url.searchParams.get("district"),
    search: url.searchParams.get("q"),
    limit: 200,
  });

  await recordApiRequest(auth.value.adminDb, {
    apiKeyId: auth.value.apiKeyId,
    userId: auth.value.userId,
    method: "GET",
    path: url.pathname,
    statusCode: 200,
    startedAt: auth.value.startedAt,
  });

  return noStoreJson({ occurrences });
}

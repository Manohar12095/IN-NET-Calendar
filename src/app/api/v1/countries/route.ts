import { authenticateApiRequest, recordApiRequest } from "@/lib/api-auth";
import { SEED_COUNTRIES } from "@/lib/global-calendar/geography-seed";
import { noStoreJson } from "@/lib/security/request-guard";

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateApiRequest(request, "read");
  if (!auth.ok) return auth.response;

  const { data } = await auth.value.adminDb
    .from("countries")
    .select("*")
    .eq("active", true)
    .order("name", { ascending: true });

  await recordApiRequest(auth.value.adminDb, {
    apiKeyId: auth.value.apiKeyId,
    userId: auth.value.userId,
    method: "GET",
    path: new URL(request.url).pathname,
    statusCode: 200,
    startedAt: auth.value.startedAt,
  });

  return noStoreJson({
    countries: data && data.length > 0 ? data : SEED_COUNTRIES,
  });
}

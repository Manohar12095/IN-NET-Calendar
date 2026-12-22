import { authenticateApiRequest, recordApiRequest } from "@/lib/api-auth";
import { INDIA_STATES_AND_UTS, TAMIL_NADU_DISTRICTS } from "@/lib/global-calendar/geography-seed";
import { noStoreJson } from "@/lib/security/request-guard";

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateApiRequest(request, "read");
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const country = (url.searchParams.get("country") || "IN").toUpperCase();
  const state = url.searchParams.get("state") || "";

  const { data: regions } = await auth.value.adminDb
    .from("administrative_regions")
    .select("*")
    .eq("country_code", country)
    .eq("active", true)
    .order("name", { ascending: true });

  let districts: unknown[] = [];
  if (state) {
    const matched = (regions ?? []).find(
      (r) =>
        r.admin1_code.toUpperCase() === state.toUpperCase() ||
        r.name.toLowerCase() === state.toLowerCase()
    );
    if (matched) {
      const { data: distRows } = await auth.value.adminDb
        .from("districts")
        .select("*")
        .eq("region_id", matched.id)
        .eq("active", true)
        .order("name", { ascending: true });
      districts = distRows ?? [];
    }
    if (districts.length === 0 && country === "IN" && state.toUpperCase() === "TN") {
      districts = TAMIL_NADU_DISTRICTS;
    }
  }

  await recordApiRequest(auth.value.adminDb, {
    apiKeyId: auth.value.apiKeyId,
    userId: auth.value.userId,
    method: "GET",
    path: url.pathname,
    statusCode: 200,
    startedAt: auth.value.startedAt,
  });

  return noStoreJson({
    country,
    regions:
      regions && regions.length > 0
        ? regions
        : country === "IN"
          ? INDIA_STATES_AND_UTS
          : [],
    districts,
  });
}

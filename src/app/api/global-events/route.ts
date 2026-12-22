import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPortalConfig } from "@/lib/admin/portal-config";
import { queryPersonalizedGlobalOccurrences } from "@/lib/global-calendar/personalization";
import { noStoreJson } from "@/lib/security/request-guard";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const start =
    url.searchParams.get("start")?.slice(0, 10) ||
    `${new Date().getUTCFullYear()}-01-01`;
  const end =
    url.searchParams.get("end")?.slice(0, 10) ||
    `${new Date().getUTCFullYear()}-12-31`;
  const country = url.searchParams.get("country")?.trim() || null;
  const state = url.searchParams.get("state")?.trim() || null;
  const district = url.searchParams.get("district")?.trim() || null;
  const q = url.searchParams.get("q")?.trim() || null;

  let userId: string | null = null;
  try {
    const sb = await createSupabaseServerClient();
    const {
      data: { user },
    } = await sb.auth.getUser();
    userId = user?.id ?? null;
  } catch {
    // Public read allowed with explicit geography filter
  }

  const [occurrences, config] = await Promise.all([
    queryPersonalizedGlobalOccurrences({
      userId,
      startDate: start,
      endDate: end,
      countryOverride: country,
      stateOverride: state,
      districtOverride: district,
      search: q,
    }),
    getPortalConfig(),
  ]);

  return noStoreJson({
    occurrences,
    globalCalendarVersion: config.globalCalendarVersion,
  });
}

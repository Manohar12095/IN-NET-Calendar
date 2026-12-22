import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import {
  INDIA_STATES_AND_UTS,
  SEED_COUNTRIES,
  TAMIL_NADU_DISTRICTS,
  US_MAJOR_STATES,
} from "@/lib/global-calendar/geography-seed";
import { noStoreJson } from "@/lib/security/request-guard";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const country = url.searchParams.get("country")?.trim().toUpperCase() || "";
  const state = url.searchParams.get("state")?.trim() || "";

  if (!isSupabaseConfigured()) {
    return noStoreJson({
      countries: SEED_COUNTRIES,
      regions: country === "IN" ? INDIA_STATES_AND_UTS : country === "US" ? US_MAJOR_STATES : [],
      districts: country === "IN" && (state === "TN" || state.toLowerCase() === "tamil nadu") ? TAMIL_NADU_DISTRICTS : [],
    });
  }

  const admin = createSupabaseAdminClient();
  const { data: dbCountries } = await admin
    .from("countries")
    .select("code, name, default_timezone, default_calendar_system")
    .eq("active", true)
    .order("name", { ascending: true });

  const countries =
    dbCountries && dbCountries.length > 0 ? dbCountries : SEED_COUNTRIES;

  let regions: Array<{ id?: string; code: string; admin1_code?: string; name: string; default_timezone?: string | null }> = [];
  if (country) {
    const { data: dbRegions } = await admin
      .from("administrative_regions")
      .select("id, admin1_code, name, default_timezone")
      .eq("country_code", country)
      .eq("active", true)
      .order("name", { ascending: true });
    if (dbRegions && dbRegions.length > 0) {
      regions = dbRegions.map((r) => ({
        id: r.id,
        code: r.admin1_code,
        admin1_code: r.admin1_code,
        name: r.name,
        default_timezone: r.default_timezone,
      }));
    } else if (country === "IN") {
      regions = INDIA_STATES_AND_UTS.map((s) => ({
        code: s.code,
        admin1_code: s.code,
        name: s.name,
        default_timezone: "Asia/Kolkata",
      }));
    } else if (country === "US") {
      regions = US_MAJOR_STATES.map((s) => ({
        code: s.code,
        admin1_code: s.code,
        name: s.name,
        default_timezone: "America/New_York",
      }));
    }
  }

  let districts: Array<{ id?: string; code: string; name: string }> = [];
  if (country && state) {
    const matchedReg = regions.find(
      (r) =>
        r.code.toUpperCase() === state.toUpperCase() ||
        r.name.toLowerCase() === state.toLowerCase()
    );
    if (matchedReg?.id) {
      const { data: dbDistricts } = await admin
        .from("districts")
        .select("id, admin2_code, name")
        .eq("country_code", country)
        .eq("region_id", matchedReg.id)
        .eq("active", true)
        .order("name", { ascending: true });
      if (dbDistricts && dbDistricts.length > 0) {
        districts = dbDistricts.map((d) => ({
          id: d.id,
          code: d.admin2_code,
          name: d.name,
        }));
      }
    }
    if (
      districts.length === 0 &&
      country === "IN" &&
      (state.toUpperCase() === "TN" || state.toLowerCase() === "tamil nadu")
    ) {
      districts = TAMIL_NADU_DISTRICTS;
    }
  }

  return noStoreJson({ countries, regions, districts });
}

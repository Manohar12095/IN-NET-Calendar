import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";

export interface SeedCountry {
  code: string;
  name: string;
  default_timezone: string;
  default_calendar_system: string;
}

// Comprehensive global ISO-2 country directory aligned with V1/V2/V3 encyclopedias
export const SEED_COUNTRIES: SeedCountry[] = [
  { code: "IN", name: "India", default_timezone: "Asia/Kolkata", default_calendar_system: "gregorian" },
  { code: "US", name: "United States", default_timezone: "America/New_York", default_calendar_system: "gregorian" },
  { code: "GB", name: "United Kingdom", default_timezone: "Europe/London", default_calendar_system: "gregorian" },
  { code: "CA", name: "Canada", default_timezone: "America/Toronto", default_calendar_system: "gregorian" },
  { code: "AU", name: "Australia", default_timezone: "Australia/Sydney", default_calendar_system: "gregorian" },
  { code: "NZ", name: "New Zealand", default_timezone: "Pacific/Auckland", default_calendar_system: "gregorian" },
  { code: "SG", name: "Singapore", default_timezone: "Asia/Singapore", default_calendar_system: "gregorian" },
  { code: "MY", name: "Malaysia", default_timezone: "Asia/Kuala_Lumpur", default_calendar_system: "gregorian" },
  { code: "LK", name: "Sri Lanka", default_timezone: "Asia/Colombo", default_calendar_system: "gregorian" },
  { code: "AE", name: "United Arab Emirates", default_timezone: "Asia/Dubai", default_calendar_system: "hijri" },
  { code: "SA", name: "Saudi Arabia", default_timezone: "Asia/Riyadh", default_calendar_system: "hijri" },
  { code: "QA", name: "Qatar", default_timezone: "Asia/Qatar", default_calendar_system: "hijri" },
  { code: "KW", name: "Kuwait", default_timezone: "Asia/Kuwait", default_calendar_system: "hijri" },
  { code: "OM", name: "Oman", default_timezone: "Asia/Muscat", default_calendar_system: "hijri" },
  { code: "BH", name: "Bahrain", default_timezone: "Asia/Bahrain", default_calendar_system: "hijri" },
  { code: "CN", name: "China", default_timezone: "Asia/Shanghai", default_calendar_system: "chinese_lunisolar" },
  { code: "JP", name: "Japan", default_timezone: "Asia/Tokyo", default_calendar_system: "gregorian" },
  { code: "KR", name: "South Korea", default_timezone: "Asia/Seoul", default_calendar_system: "chinese_lunisolar" },
  { code: "TH", name: "Thailand", default_timezone: "Asia/Bangkok", default_calendar_system: "buddhist" },
  { code: "VN", name: "Vietnam", default_timezone: "Asia/Ho_Chi_Minh", default_calendar_system: "chinese_lunisolar" },
  { code: "ID", name: "Indonesia", default_timezone: "Asia/Jakarta", default_calendar_system: "gregorian" },
  { code: "PH", name: "Philippines", default_timezone: "Asia/Manila", default_calendar_system: "gregorian" },
  { code: "NP", name: "Nepal", default_timezone: "Asia/Kathmandu", default_calendar_system: "bikram_sambat" },
  { code: "BD", name: "Bangladesh", default_timezone: "Asia/Dhaka", default_calendar_system: "gregorian" },
  { code: "PK", name: "Pakistan", default_timezone: "Asia/Karachi", default_calendar_system: "hijri" },
  { code: "DE", name: "Germany", default_timezone: "Europe/Berlin", default_calendar_system: "gregorian" },
  { code: "FR", name: "France", default_timezone: "Europe/Paris", default_calendar_system: "gregorian" },
  { code: "IT", name: "Italy", default_timezone: "Europe/Rome", default_calendar_system: "gregorian" },
  { code: "ES", name: "Spain", default_timezone: "Europe/Madrid", default_calendar_system: "gregorian" },
  { code: "PT", name: "Portugal", default_timezone: "Europe/Lisbon", default_calendar_system: "gregorian" },
  { code: "NL", name: "Netherlands", default_timezone: "Europe/Amsterdam", default_calendar_system: "gregorian" },
  { code: "BE", name: "Belgium", default_timezone: "Europe/Brussels", default_calendar_system: "gregorian" },
  { code: "CH", name: "Switzerland", default_timezone: "Europe/Zurich", default_calendar_system: "gregorian" },
  { code: "AT", name: "Austria", default_timezone: "Europe/Vienna", default_calendar_system: "gregorian" },
  { code: "SE", name: "Sweden", default_timezone: "Europe/Stockholm", default_calendar_system: "gregorian" },
  { code: "NO", name: "Norway", default_timezone: "Europe/Oslo", default_calendar_system: "gregorian" },
  { code: "DK", name: "Denmark", default_timezone: "Europe/Copenhagen", default_calendar_system: "gregorian" },
  { code: "FI", name: "Finland", default_timezone: "Europe/Helsinki", default_calendar_system: "gregorian" },
  { code: "IE", name: "Ireland", default_timezone: "Europe/Dublin", default_calendar_system: "gregorian" },
  { code: "PL", name: "Poland", default_timezone: "Europe/Warsaw", default_calendar_system: "gregorian" },
  { code: "CZ", name: "Czechia", default_timezone: "Europe/Prague", default_calendar_system: "gregorian" },
  { code: "GR", name: "Greece", default_timezone: "Europe/Athens", default_calendar_system: "gregorian" },
  { code: "TR", name: "Turkey", default_timezone: "Europe/Istanbul", default_calendar_system: "gregorian" },
  { code: "RU", name: "Russia", default_timezone: "Europe/Moscow", default_calendar_system: "gregorian" },
  { code: "UA", name: "Ukraine", default_timezone: "Europe/Kyiv", default_calendar_system: "gregorian" },
  { code: "IL", name: "Israel", default_timezone: "Asia/Jerusalem", default_calendar_system: "hebrew" },
  { code: "IR", name: "Iran", default_timezone: "Asia/Tehran", default_calendar_system: "zoroastrian" },
  { code: "EG", name: "Egypt", default_timezone: "Africa/Cairo", default_calendar_system: "gregorian" },
  { code: "NG", name: "Nigeria", default_timezone: "Africa/Lagos", default_calendar_system: "gregorian" },
  { code: "KE", name: "Kenya", default_timezone: "Africa/Nairobi", default_calendar_system: "gregorian" },
  { code: "ZA", name: "South Africa", default_timezone: "Africa/Johannesburg", default_calendar_system: "gregorian" },
  { code: "ET", name: "Ethiopia", default_timezone: "Africa/Addis_Ababa", default_calendar_system: "ethiopian" },
  { code: "MA", name: "Morocco", default_timezone: "Africa/Casablanca", default_calendar_system: "hijri" },
  { code: "BR", name: "Brazil", default_timezone: "America/Sao_Paulo", default_calendar_system: "gregorian" },
  { code: "MX", name: "Mexico", default_timezone: "America/Mexico_City", default_calendar_system: "gregorian" },
  { code: "AR", name: "Argentina", default_timezone: "America/Argentina/Buenos_Aires", default_calendar_system: "gregorian" },
  { code: "CL", name: "Chile", default_timezone: "America/Santiago", default_calendar_system: "gregorian" },
  { code: "CO", name: "Colombia", default_timezone: "America/Bogota", default_calendar_system: "gregorian" },
  { code: "PE", name: "Peru", default_timezone: "America/Lima", default_calendar_system: "gregorian" },
  { code: "BO", name: "Bolivia", default_timezone: "America/La_Paz", default_calendar_system: "gregorian" },
  { code: "CU", name: "Cuba", default_timezone: "America/Havana", default_calendar_system: "gregorian" },
  { code: "AL", name: "Albania", default_timezone: "Europe/Tirane", default_calendar_system: "gregorian" },
  { code: "BA", name: "Bosnia and Herzegovina", default_timezone: "Europe/Sarajevo", default_calendar_system: "gregorian" },
  { code: "HR", name: "Croatia", default_timezone: "Europe/Zagreb", default_calendar_system: "gregorian" },
  { code: "CY", name: "Cyprus", default_timezone: "Asia/Nicosia", default_calendar_system: "gregorian" },
  { code: "LA", name: "Laos", default_timezone: "Asia/Vientiane", default_calendar_system: "buddhist" },
  { code: "KH", name: "Cambodia", default_timezone: "Asia/Phnom_Penh", default_calendar_system: "buddhist" },
  { code: "MM", name: "Myanmar", default_timezone: "Asia/Yangon", default_calendar_system: "buddhist" },
  { code: "MN", name: "Mongolia", default_timezone: "Asia/Ulaanbaatar", default_calendar_system: "gregorian" },
  { code: "TZ", name: "Tanzania", default_timezone: "Africa/Dar_es_Salaam", default_calendar_system: "gregorian" },
  { code: "GH", name: "Ghana", default_timezone: "Africa/Accra", default_calendar_system: "gregorian" },
  { code: "SN", name: "Senegal", default_timezone: "Africa/Dakar", default_calendar_system: "hijri" },
  { code: "IS", name: "Iceland", default_timezone: "Atlantic/Reykjavik", default_calendar_system: "gregorian" },
  { code: "LU", name: "Luxembourg", default_timezone: "Europe/Luxembourg", default_calendar_system: "gregorian" },
  { code: "BT", name: "Bhutan", default_timezone: "Asia/Thimphu", default_calendar_system: "buddhist" },
  { code: "EU", name: "European Union", default_timezone: "Europe/Brussels", default_calendar_system: "gregorian" },
];

export const INDIA_STATES_AND_UTS: Array<{ code: string; name: string; type: string }> = [
  { code: "AN", name: "Andaman and Nicobar Islands", type: "union_territory" },
  { code: "AP", name: "Andhra Pradesh", type: "state" },
  { code: "AR", name: "Arunachal Pradesh", type: "state" },
  { code: "AS", name: "Assam", type: "state" },
  { code: "BR", name: "Bihar", type: "state" },
  { code: "CH", name: "Chandigarh", type: "union_territory" },
  { code: "CT", name: "Chhattisgarh", type: "state" },
  { code: "DN", name: "Dadra and Nagar Haveli and Daman and Diu", type: "union_territory" },
  { code: "DL", name: "Delhi", type: "union_territory" },
  { code: "GA", name: "Goa", type: "state" },
  { code: "GJ", name: "Gujarat", type: "state" },
  { code: "HR", name: "Haryana", type: "state" },
  { code: "HP", name: "Himachal Pradesh", type: "state" },
  { code: "JK", name: "Jammu and Kashmir", type: "union_territory" },
  { code: "JH", name: "Jharkhand", type: "state" },
  { code: "KA", name: "Karnataka", type: "state" },
  { code: "KL", name: "Kerala", type: "state" },
  { code: "LA", name: "Ladakh", type: "union_territory" },
  { code: "LD", name: "Lakshadweep", type: "union_territory" },
  { code: "MP", name: "Madhya Pradesh", type: "state" },
  { code: "MH", name: "Maharashtra", type: "state" },
  { code: "MN", name: "Manipur", type: "state" },
  { code: "ML", name: "Meghalaya", type: "state" },
  { code: "MZ", name: "Mizoram", type: "state" },
  { code: "NL", name: "Nagaland", type: "state" },
  { code: "OR", name: "Odisha", type: "state" },
  { code: "PY", name: "Puducherry", type: "union_territory" },
  { code: "PB", name: "Punjab", type: "state" },
  { code: "RJ", name: "Rajasthan", type: "state" },
  { code: "SK", name: "Sikkim", type: "state" },
  { code: "TN", name: "Tamil Nadu", type: "state" },
  { code: "TG", name: "Telangana", type: "state" },
  { code: "TR", name: "Tripura", type: "state" },
  { code: "UP", name: "Uttar Pradesh", type: "state" },
  { code: "UT", name: "Uttarakhand", type: "state" },
  { code: "WB", name: "West Bengal", type: "state" },
];

// All 38 official revenue districts of Tamil Nadu (2019 reorganizations included)
export const TAMIL_NADU_DISTRICTS: Array<{ code: string; name: string }> = [
  { code: "ARI", name: "Ariyalur" },
  { code: "CGL", name: "Chengalpattu" },
  { code: "CHN", name: "Chennai" },
  { code: "CBE", name: "Coimbatore" },
  { code: "CUD", name: "Cuddalore" },
  { code: "DPI", name: "Dharmapuri" },
  { code: "DGL", name: "Dindigul" },
  { code: "ERD", name: "Erode" },
  { code: "KKL", name: "Kallakurichi" },
  { code: "KPM", name: "Kanchipuram" },
  { code: "KKM", name: "Kanyakumari" },
  { code: "KAR", name: "Karur" },
  { code: "KRI", name: "Krishnagiri" },
  { code: "MDU", name: "Madurai" },
  { code: "MYD", name: "Mayiladuthurai" },
  { code: "NGP", name: "Nagapattinam" },
  { code: "NMK", name: "Namakkal" },
  { code: "NLG", name: "Nilgiris" },
  { code: "PBL", name: "Perambalur" },
  { code: "PDK", name: "Pudukkottai" },
  { code: "RMD", name: "Ramanathapuram" },
  { code: "RNP", name: "Ranipet" },
  { code: "SLM", name: "Salem" },
  { code: "SVG", name: "Sivaganga" },
  { code: "TSI", name: "Tenkasi" },
  { code: "TNJ", name: "Thanjavur" },
  { code: "THN", name: "Theni" },
  { code: "TTK", name: "Thoothukudi" },
  { code: "TRY", name: "Tiruchirappalli" },
  { code: "TNV", name: "Tirunelveli" },
  { code: "TPT", name: "Tirupattur" },
  { code: "TPR", name: "Tiruppur" },
  { code: "TLR", name: "Tiruvallur" },
  { code: "TVM", name: "Tiruvannamalai" },
  { code: "TVR", name: "Tiruvarur" },
  { code: "VLR", name: "Vellore" },
  { code: "VPM", name: "Villupuram" },
  { code: "VNR", name: "Virudhunagar" },
];

export const US_MAJOR_STATES = [
  { code: "AL", name: "Alabama" },
  { code: "AK", name: "Alaska" },
  { code: "AZ", name: "Arizona" },
  { code: "CA", name: "California" },
  { code: "CO", name: "Colorado" },
  { code: "FL", name: "Florida" },
  { code: "GA", name: "Georgia" },
  { code: "HI", name: "Hawaii" },
  { code: "IL", name: "Illinois" },
  { code: "LA", name: "Louisiana" },
  { code: "MA", name: "Massachusetts" },
  { code: "NM", name: "New Mexico" },
  { code: "NY", name: "New York" },
  { code: "NC", name: "North Carolina" },
  { code: "PA", name: "Pennsylvania" },
  { code: "TX", name: "Texas" },
  { code: "WA", name: "Washington" },
];

export const COUNTRY_NAME_TO_CODE: Record<string, string> = Object.fromEntries(
  SEED_COUNTRIES.map((c) => [c.name.toLowerCase(), c.code])
);

export function resolveCountryCode(name: string | null | undefined): string | null {
  if (!name) return null;
  const cleaned = name.trim().toLowerCase();
  if (COUNTRY_NAME_TO_CODE[cleaned]) return COUNTRY_NAME_TO_CODE[cleaned]!;
  if (cleaned === "usa" || cleaned === "united states of america") return "US";
  if (cleaned === "uk" || cleaned === "great britain") return "GB";
  if (cleaned === "uae") return "AE";
  if (cleaned === "south korea" || cleaned === "republic of korea") return "KR";
  if (cleaned === "the gambia" || cleaned === "gambia") return "GM";
  if (cleaned === "czech republic") return "CZ";
  return null;
}

export async function ensureBaseGeographySeeded(): Promise<{
  countries: number;
  regions: number;
  districts: number;
}> {
  const admin = createSupabaseAdminClient();

  await admin
    .from("countries")
    .upsert(SEED_COUNTRIES, { onConflict: "code" });

  const regionRows: Database["public"]["Tables"]["administrative_regions"]["Insert"][] = [
    ...INDIA_STATES_AND_UTS.map((s) => ({
      country_code: "IN",
      admin1_code: s.code,
      name: s.name,
      region_type: s.type,
      default_timezone: "Asia/Kolkata",
    })),
    ...US_MAJOR_STATES.map((s) => ({
      country_code: "US",
      admin1_code: s.code,
      name: s.name,
      region_type: "state",
      default_timezone: "America/New_York",
    })),
    { country_code: "CA", admin1_code: "ON", name: "Ontario", region_type: "province", default_timezone: "America/Toronto" },
    { country_code: "CA", admin1_code: "QC", name: "Quebec", region_type: "province", default_timezone: "America/Toronto" },
    { country_code: "CA", admin1_code: "BC", name: "British Columbia", region_type: "province", default_timezone: "America/Vancouver" },
    { country_code: "CA", admin1_code: "AB", name: "Alberta", region_type: "province", default_timezone: "America/Edmonton" },
    { country_code: "AU", admin1_code: "NSW", name: "New South Wales", region_type: "state", default_timezone: "Australia/Sydney" },
    { country_code: "AU", admin1_code: "VIC", name: "Victoria", region_type: "state", default_timezone: "Australia/Melbourne" },
    { country_code: "AU", admin1_code: "QLD", name: "Queensland", region_type: "state", default_timezone: "Australia/Brisbane" },
    { country_code: "GB", admin1_code: "ENG", name: "England", region_type: "nation", default_timezone: "Europe/London" },
    { country_code: "GB", admin1_code: "SCT", name: "Scotland", region_type: "nation", default_timezone: "Europe/London" },
    { country_code: "GB", admin1_code: "WLS", name: "Wales", region_type: "nation", default_timezone: "Europe/London" },
    { country_code: "GB", admin1_code: "NIR", name: "Northern Ireland", region_type: "nation", default_timezone: "Europe/London" },
  ];

  await admin
    .from("administrative_regions")
    .upsert(regionRows, { onConflict: "country_code,admin1_code" });

  const { data: tnRegion } = await admin
    .from("administrative_regions")
    .select("id")
    .eq("country_code", "IN")
    .eq("admin1_code", "TN")
    .single();

  if (tnRegion) {
    await admin.from("districts").upsert(
      TAMIL_NADU_DISTRICTS.map((d) => ({
        country_code: "IN",
        region_id: tnRegion.id,
        admin2_code: d.code,
        name: d.name,
        active: true,
        notes:
          d.code === "KKL"
            ? "Formed 2019 from Villupuram district; includes Koovagam & Ulundurpet."
            : null,
      })),
      { onConflict: "country_code,region_id,admin2_code" }
    );
  }

  await admin.from("global_calendars").upsert(
    [
      {
        slug: "global-un-observances",
        name: "Global UN & International Observances",
        description: "Worldwide awareness days, UNESCO dates & international cycles",
        calendar_type: "observance",
        default_calendar_system: "gregorian",
      },
      {
        slug: "global-national-days",
        name: "World National Days & State Anniversaries",
        description: "Global national days directory across nations",
        calendar_type: "country",
        default_calendar_system: "gregorian",
      },
      {
        slug: "india-national-states",
        name: "India National & State Festivals",
        description: "Indian national holidays and 36 states/UT cultural celebrations",
        calendar_type: "country",
        country_code: "IN",
        default_calendar_system: "hindu_lunisolar",
      },
      {
        slug: "tamil-nadu-38-districts",
        name: "Tamil Nadu State & 38-District Calendar",
        description: "Notified Tamil Nadu public holidays and district temple/cultural festivals",
        calendar_type: "state",
        country_code: "IN",
        region_id: tnRegion?.id ?? null,
        default_calendar_system: "tamil",
      },
    ],
    { onConflict: "slug" }
  );

  return {
    countries: SEED_COUNTRIES.length,
    regions: regionRows.length,
    districts: TAMIL_NADU_DISTRICTS.length,
  };
}

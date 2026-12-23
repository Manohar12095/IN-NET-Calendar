import type { ComputedAnnualInstance } from "@/lib/global-calendar/date-systems";

export interface ParsedEncyclopediaRecord {
  event_key: string;
  canonical_name: string;
  local_name: string | null;
  alternate_names: string[];
  description: string;
  country_code: string | null;
  admin1_code: string | null;
  state_or_province: string | null;
  district_or_county: string | null;
  locality: string | null;
  time_zone: string;
  calendar_system: string;
  date_rule: string;
  category_slug: string;
  official_status: string;
  holiday_scope: string;
  event_type: string;
  source_volume: "V1" | "V2" | "V3";
  source_section: string;
  raw_source_text: string;
  notes: string | null;
  source_url: string | null;
  instances: ComputedAnnualInstance[];
}

export interface EncyclopediaParseSummary {
  records: ParsedEncyclopediaRecord[];
  duplicatesSkipped: number;
  correctionsApplied: string[];
  countsByVolume: Record<"V1" | "V2" | "V3", number>;
}

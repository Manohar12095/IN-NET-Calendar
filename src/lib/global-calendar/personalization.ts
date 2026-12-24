import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { getPortalConfig } from "@/lib/admin/portal-config";

export interface EnabledCalendarLayers {
  international_events: boolean;
  global_awareness_days: boolean;
  country_holidays: boolean;
  state_holidays: boolean;
  district_festivals: boolean;
  city_festivals: boolean;
  religious_events: boolean;
  cultural_festivals: boolean;
  sports_entertainment: boolean;
  astronomy_seasonal: boolean;
  user_events: boolean;
}

export const DEFAULT_ENABLED_LAYERS: EnabledCalendarLayers = {
  international_events: true,
  global_awareness_days: true,
  country_holidays: true,
  state_holidays: true,
  district_festivals: true,
  city_festivals: true,
  religious_events: false,
  cultural_festivals: true,
  sports_entertainment: false,
  astronomy_seasonal: true,
  user_events: true,
};

export interface PersonalizedGlobalOccurrence {
  instanceId: string;
  eventId: string;
  eventKey: string;
  canonicalName: string;
  localName: string | null;
  description: string | null;
  startDate: string;
  endDate: string;
  calendarSystem: string;
  categorySlug: string | null;
  layerKey: string;
  scopeKind: "personal" | "global_holiday" | "regional_festival" | "observance";
  countryCode: string | null;
  stateOrProvince: string | null;
  districtOrCounty: string | null;
  locality: string | null;
  officialStatus: string;
  confirmationStatus: string;
  isHiddenByUser: boolean;
  isSavedByUser: boolean;
  personalNote: string | null;
  sourceLocationLabel: string;
}

const CATEGORY_TO_LAYER: Record<string, keyof EnabledCalendarLayers> = {
  international_observance: "international_events",
  awareness_day: "global_awareness_days",
  national_holiday: "country_holidays",
  state_holiday: "state_holidays",
  district_festival: "district_festivals",
  city_event: "city_festivals",
  religious_festival: "religious_events",
  cultural_festival: "cultural_festivals",
  sports_event: "sports_entertainment",
  arts_trade: "sports_entertainment",
  seasonal_astronomy: "astronomy_seasonal",
};

export async function getUserPersonalizationBundle(userId: string) {
  if (!isSupabaseConfigured()) {
    return {
      locationPrefs: null,
      savedLocations: [],
      calendarPrefs: {
        enabled_layers: DEFAULT_ENABLED_LAYERS,
        selected_theme_id: null,
        allow_festival_auto_theme: true,
        working_hours: { start: "09:00", end: "18:00", days: [1, 2, 3, 4, 5] },
        sound_enabled: false,
        default_event_duration_min: 60,
      },
      recommendationPrefs: null,
      activeTheme: null,
      activeThemeRuleName: null as string | null,
      availableThemes: [],
      consentState: {
        analytics: true,
        announcements: true,
        location_device: false,
      },
      globalCalendarVersion: 1,
    };
  }

  const admin = createSupabaseAdminClient();
  const [locRes, savedRes, calRes, recRes, themesRes, rulesRes, consentsRes, config] =
    await Promise.all([
      admin.from("user_location_preferences").select("*").eq("user_id", userId).maybeSingle(),
      admin.from("user_saved_locations").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      admin.from("user_calendar_preferences").select("*").eq("user_id", userId).maybeSingle(),
      admin.from("user_recommendation_preferences").select("*").eq("user_id", userId).maybeSingle(),
      admin.from("theme_definitions").select("*").order("name", { ascending: true }),
      admin.from("scheduled_theme_rules").select("*").eq("enabled", true).order("priority", { ascending: false }),
      admin
        .from("consent_records")
        .select("consent_type, granted, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50),
      getPortalConfig(),
    ]);

  const calPrefs = calRes.data
    ? {
        ...calRes.data,
        enabled_layers: {
          ...DEFAULT_ENABLED_LAYERS,
          ...((calRes.data.enabled_layers &&
          typeof calRes.data.enabled_layers === "object"
            ? calRes.data.enabled_layers
            : {}) as Partial<EnabledCalendarLayers>),
        },
      }
    : {
        enabled_layers: DEFAULT_ENABLED_LAYERS,
        selected_theme_id: null,
        allow_festival_auto_theme: true,
        working_hours: { start: "09:00", end: "18:00", days: [1, 2, 3, 4, 5] },
        sound_enabled: false,
        default_event_duration_min: 60,
      };

  const todayYmd = new Date().toISOString().slice(0, 10);
  const allThemes = themesRes.data ?? [];
  const rules = rulesRes.data ?? [];

  let activeTheme = allThemes.find((t) => t.is_active) ?? allThemes[0] ?? null;
  let activeThemeRuleName: string | null = null;
  if (calPrefs.selected_theme_id) {
    const manual = allThemes.find((t) => t.id === calPrefs.selected_theme_id);
    if (manual) activeTheme = manual;
  } else if (calPrefs.allow_festival_auto_theme) {
    const userCountry = locRes.data?.country_code?.toUpperCase() || null;
    const userState = locRes.data?.admin1_code?.toUpperCase() || null;
    const matchedRule = rules.find((r) => {
      if (!r.auto_activate) return false;
      if (todayYmd < r.start_date || todayYmd > r.end_date) return false;
      if (r.country_code && r.country_code.toUpperCase() !== userCountry) return false;
      if (r.admin1_code && r.admin1_code.toUpperCase() !== userState) return false;
      return true;
    });
    if (matchedRule) {
      const festivalTheme = allThemes.find((t) => t.id === matchedRule.theme_id);
      if (festivalTheme) {
        activeTheme = festivalTheme;
        activeThemeRuleName = matchedRule.name;
      }
    }
  }

  const latestConsents = new Map<string, boolean>();
  for (const row of consentsRes.data ?? []) {
    if (!latestConsents.has(row.consent_type)) {
      latestConsents.set(row.consent_type, Boolean(row.granted));
    }
  }

  return {
    locationPrefs: locRes.data ?? null,
    savedLocations: savedRes.data ?? [],
    calendarPrefs: calPrefs,
    recommendationPrefs: recRes.data ?? null,
    activeTheme,
    activeThemeRuleName,
    availableThemes: allThemes,
    consentState: {
      analytics: latestConsents.get("analytics") ?? true,
      announcements: latestConsents.get("announcements") ?? true,
      location_device:
        latestConsents.get("location_device") ??
        locRes.data?.location_permission_status === "granted",
    },
    globalCalendarVersion: config.globalCalendarVersion,
  };
}

export async function queryPersonalizedGlobalOccurrences(params: {
  userId?: string | null;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  countryOverride?: string | null;
  stateOverride?: string | null;
  districtOverride?: string | null;
  search?: string | null;
  limit?: number;
}): Promise<PersonalizedGlobalOccurrence[]> {
  if (!isSupabaseConfigured()) return [];

  const admin = createSupabaseAdminClient();
  let userCountry = params.countryOverride?.toUpperCase() ?? null;
  let userState = params.stateOverride ?? null;
  let userDistrict = params.districtOverride ?? null;
  let layers = { ...DEFAULT_ENABLED_LAYERS };
  const overridesMap = new Map<
    string,
    { is_hidden: boolean; is_saved: boolean; personal_note: string | null }
  >();
  const travelCountries = new Set<string>();

  if (params.userId) {
    const [locRes, calRes, overridesRes, savedLocRes] = await Promise.all([
      admin.from("user_location_preferences").select("*").eq("user_id", params.userId).maybeSingle(),
      admin.from("user_calendar_preferences").select("enabled_layers").eq("user_id", params.userId).maybeSingle(),
      admin.from("user_event_overrides").select("global_event_id, is_hidden, is_saved, personal_note").eq("user_id", params.userId),
      admin.from("user_saved_locations").select("*").eq("user_id", params.userId),
    ]);

    if (!userCountry && locRes.data?.country_code) {
      userCountry = locRes.data.country_code.toUpperCase();
    }
    if (!userState && (locRes.data?.state_name || locRes.data?.admin1_code)) {
      userState = locRes.data.state_name || locRes.data.admin1_code;
    }
    if (!userDistrict && locRes.data?.district_name) {
      userDistrict = locRes.data.district_name;
    }
    if (calRes.data?.enabled_layers && typeof calRes.data.enabled_layers === "object") {
      layers = {
        ...layers,
        ...(calRes.data.enabled_layers as Partial<EnabledCalendarLayers>),
      };
    }
    for (const ov of overridesRes.data ?? []) {
      overridesMap.set(ov.global_event_id, {
        is_hidden: ov.is_hidden,
        is_saved: ov.is_saved,
        personal_note: ov.personal_note,
      });
    }
    for (const sl of savedLocRes.data ?? []) {
      if (!sl.country_code) continue;
      const inWindow =
        (!sl.active_from || sl.active_from <= params.endDate) &&
        (!sl.active_to || sl.active_to >= params.startDate);
      if (sl.is_travel && inWindow) {
        travelCountries.add(sl.country_code.toUpperCase());
      }
    }
  }

  const qLower = params.search?.trim().toLowerCase() ?? "";
  const resultLimit = Math.max(1, Math.min(params.limit ?? 350, 5_000));
  const pageSize = 1_000;
  const maxPages = 60;
  const results: PersonalizedGlobalOccurrence[] = [];

  // Paginate date-ordered instances and filter in memory. Applying a single
  // small database limit before geography/search/layer filtering would drop
  // matching imported events whenever the date window contains many rows.
  for (let page = 0, offset = 0; page < maxPages && results.length < resultLimit; page++, offset += pageSize) {
    const { data: rows, error } = await admin
      .from("calendar_event_instances")
      .select(
        `
        id,
        event_id,
        local_start_date,
        local_end_date,
        confirmation_status,
        calendar_events!inner (
          id,
          event_key,
          canonical_name,
          local_name,
          description,
          calendar_system,
          category_slug,
          country_code,
          admin1_code,
          state_or_province,
          district_or_county,
          locality,
          official_status,
          holiday_scope,
          is_published,
          event_visibility,
          deleted_at
        )
      `
      )
      .eq("publication_status", "published")
      .gte("local_end_date", params.startDate)
      .lte("local_start_date", params.endDate)
      .eq("calendar_events.is_published", true)
      .eq("calendar_events.event_visibility", "published")
      .is("calendar_events.deleted_at", null)
      .order("local_start_date", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error || !rows || rows.length === 0) break;

    for (const row of rows) {
      const ev = row.calendar_events as unknown as {
        id: string;
        event_key: string;
        canonical_name: string;
        local_name: string | null;
        description: string | null;
        calendar_system: string;
        category_slug: string | null;
        country_code: string | null;
        admin1_code: string | null;
        state_or_province: string | null;
        district_or_county: string | null;
        locality: string | null;
        official_status: string;
        holiday_scope: string;
      } | null;

      if (!ev) continue;

      // Geographic matching:
      // 1. Global (no country_code) ALWAYS eligible
      // 2. Country match (userCountry or active travel country)
      // 3. If event specifies state_or_province, require match if userState configured
      // 4. If event specifies district_or_county, include if userDistrict matches OR if user selected only state
      const evCountry = ev.country_code?.toUpperCase() || null;
      let sourceLabel = "Global";

      if (evCountry) {
        const matchesHome = Boolean(userCountry && evCountry === userCountry);
        const matchesTravel = travelCountries.has(evCountry);
        if (!matchesHome && !matchesTravel) continue;
        sourceLabel = matchesTravel && !matchesHome ? `Travel (${evCountry})` : evCountry;

        if (ev.state_or_province && userState && matchesHome) {
          const stMatch =
            ev.state_or_province.toLowerCase() === userState.toLowerCase() ||
            ev.admin1_code?.toLowerCase() === userState.toLowerCase();
          if (!stMatch) continue;
          sourceLabel = ev.state_or_province;
        }

        if (ev.district_or_county && userDistrict && matchesHome) {
          if (ev.district_or_county.toLowerCase() !== userDistrict.toLowerCase()) {
            continue;
          }
          sourceLabel = `${ev.district_or_county}, ${ev.state_or_province ?? evCountry}`;
        }
      }

      const layerKey =
        CATEGORY_TO_LAYER[ev.category_slug ?? ""] ?? "cultural_festivals";
      if (!layers[layerKey]) continue;

      if (qLower) {
        const hay = `${ev.canonical_name} ${ev.local_name ?? ""} ${ev.description ?? ""} ${ev.state_or_province ?? ""} ${ev.district_or_county ?? ""}`.toLowerCase();
        if (!hay.includes(qLower)) continue;
      }

      const ov = overridesMap.get(ev.id);
      if (ov?.is_hidden) continue;

      const scopeKind: PersonalizedGlobalOccurrence["scopeKind"] =
        ev.holiday_scope === "national" || ev.holiday_scope === "state"
          ? "global_holiday"
          : ev.category_slug === "international_observance" ||
              ev.category_slug === "awareness_day"
            ? "observance"
            : "regional_festival";

      results.push({
        instanceId: row.id,
        eventId: ev.id,
        eventKey: ev.event_key,
        canonicalName: ev.canonical_name,
        localName: ev.local_name,
        description: ev.description,
        startDate: row.local_start_date,
        endDate: row.local_end_date,
        calendarSystem: ev.calendar_system,
        categorySlug: ev.category_slug,
        layerKey,
        scopeKind,
        countryCode: ev.country_code,
        stateOrProvince: ev.state_or_province,
        districtOrCounty: ev.district_or_county,
        locality: ev.locality,
        officialStatus: ev.official_status,
        confirmationStatus: row.confirmation_status,
        isHiddenByUser: Boolean(ov?.is_hidden),
        isSavedByUser: Boolean(ov?.is_saved),
        personalNote: ov?.personal_note ?? null,
        sourceLocationLabel: sourceLabel,
      });

      if (results.length >= resultLimit) break;
    }

    if (rows.length < pageSize) break;
  }

  return results.sort((a, b) => a.startDate.localeCompare(b.startDate));
}

import {
  computeAnnualInstancesForRule,
  inferCalendarSystem,
  type ComputedAnnualInstance,
} from "@/lib/global-calendar/date-systems";
import {
  INDIA_STATES_AND_UTS,
  resolveCountryCode,
  resolveCountryFromText,
} from "@/lib/global-calendar/geography-seed";
import {
  COUNTRY_TIMEZONES,
  emptyGeo,
  titleCaseHeading,
  withGeo,
  type GeoContext,
} from "@/lib/global-calendar/encyclopedia-geo";
import {
  classifyCategory,
  cleanTitle,
  extractDateRule,
  isAcceptableTitle,
  normalizeSlugKey,
  splitAliases,
  stripTags,
} from "@/lib/global-calendar/encyclopedia-text";
import type { ParsedEncyclopediaRecord } from "@/lib/global-calendar/encyclopedia-types";

const MONTH_NUM: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const ISO3_TO_ISO2: Record<string, string> = {
  BEN: "BJ",
  SEN: "SN",
  DZA: "DZ",
  ETH: "ET",
  PNG: "PG",
  BGD: "BD",
  NPL: "NP",
  BTN: "BT",
  MNG: "MN",
  TWN: "TW",
  IDN: "ID",
  LAO: "LA",
  PAN: "PA",
  IND: "IN",
};

const V4_EXISTING_KEY_ALIASES: Record<string, string> = {
  // Section T / U4 / U2 / U1 overlap with existing V1/V2 records
  "international day of banks": "global-international-day-of-banks",
  "pushkar camel and livestock fair": "in-rj-pushkar-fair",
  "theyyam season and individual theyyam performances": "in-kl-theyyam-season",
  "bali jatra": "in-or-bali-jatra",
  "surajkund international crafts mela": "in-hr-surajkund-international-crafts-mela",
  "poush mela": "in-wb-poush-mela",
  "tarnetar fair": "in-gj-tarnetar-fair",
  "wangala": "in-ml-wangala",
  "ambubachi mela": "in-as-ambubachi-mela-at-kamakhya",
  "bastar dussehra": "in-ct-bastar-dussehra",
  "bhagoria haat": "in-mp-bhagoria-haat-festival",
  "aranmula uthrattathi vallamkali": "in-kl-aranmula-uthrittathi-vallamkali",
  "paro tshechu": "bt-paro-tshechu",
  "thimphu tshechu": "bt-thimphu-tshechu",
  "lao new year": "la-pi-mai-lao",
  "yanshui beehive fireworks festival": "tw-yanshui-beehive-fireworks-festival-in-tainan",
  // Section U5 overlap with V3 J1-J3 series
  "summer olympic games": "v3-global-summer-olympic-games",
  "winter olympic games": "v3-global-winter-olympic-games",
  "paralympic games": "v3-global-summer-paralympic-games",
  "asian games": "v3-global-asian-games",
  "asian winter games": "v3-global-asian-winter-games",
  "commonwealth games": "v3-global-commonwealth-games",
  "pan american games": "v3-global-pan-american-games",
  "african games": "v3-global-african-games",
  "fifa men's world cup": "v3-global-fifa-mens-world-cup",
  "fifa women's world cup": "v3-global-fifa-womens-world-cup",
  "icc men's cricket world cup": "v3-global-icc-mens-cricket-world-cup-one-day-international-format",
  "icc women's cricket world cup": "v3-global-icc-womens-cricket-world-cup-one-day-international-format",
  "icc men's t20 world cup": "v3-global-icc-mens-and-womens-t20-world-cups",
  "world test championship final": "v3-global-icc-world-test-championship-final",
  "tour de france": "v3-global-tour-de-france",
  "giro d'italia": "v3-global-giro-ditalia",
  "vuelta a espana": "v3-global-vuelta-a-espa-a",
  "boston marathon": "v3-global-boston-marathon",
  "london marathon": "v3-global-london-marathon",
  "new york city marathon": "v3-global-new-york-city-marathon",
  "world athletics championships": "v3-global-world-athletics-championships",
  "world aquatics championships": "v3-global-world-aquatics-championships",
  "cannes film festival": "v3-fr-cannes-film-festival",
  "venice international film festival": "v3-it-venice-international-film-festival",
  "toronto international film festival": "v3-ca-toronto-international-film-festival-tiff",
  "sundance film festival": "v3-global-sundance-film-festival",
  "busan international film festival": "v3-kr-busan-international-film-festival",
  "edinburgh festival fringe": "v3-gb-edinburgh-international-festival-and-edinburgh-festival-fringe",
  "glastonbury festival": "v3-gb-glastonbury-festival",
  "montreux jazz festival": "v3-ch-montreux-jazz-festival",
  "art basel": "v3-global-art-basel",
  "frankfurt book fair": "v3-de-frankfurt-book-fair",
  "hay festival": "v3-gb-hay-festival-of-literature-and-arts",
  "consumer electronics show": "v3-us-ces-consumer-electronics-show",
  "mobile world congress": "v3-es-mobile-world-congress-mwc",
  "hannover messe": "v3-de-hannover-messe",
  "farnborough international airshow": "v3-gb-farnborough-international-airshow",
  "paris air show": "v3-fr-paris-air-show-international-paris-air-show",
};

function normMatchName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘`]/g, "'")
    .replace(/\([^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function resolveV4ExistingAliasKey(canonicalName: string): string | null {
  const norm = normMatchName(canonicalName);
  return V4_EXISTING_KEY_ALIASES[norm] ?? null;
}

function isoDate(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function parseExplicitYearSpan(
  text: string,
  defaultYear?: number
): { year: number; start: string; end: string } | null {
  const cleaned = text.replace(/\s+/g, " ").trim();
  const monthPat =
    "(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";

  // Cross-year range: "24 Dec 2027–01 Jan 2028"
  const crossYearRe = new RegExp(
    `\\b(\\d{1,2})\\s+${monthPat}\\s+(20\\d{2})\\s*[–\\-]\\s*(\\d{1,2})\\s+${monthPat}\\s+(20\\d{2})\\b`,
    "i"
  );
  const cy = cleaned.match(crossYearRe);
  if (cy) {
    const m1 = MONTH_NUM[cy[2]!.toLowerCase()];
    const m2 = MONTH_NUM[cy[5]!.toLowerCase()];
    if (m1 && m2) {
      const y1 = Number(cy[3]);
      const y2 = Number(cy[6]);
      return {
        year: y1,
        start: isoDate(y1, m1, Number(cy[1])),
        end: isoDate(y2, m2, Number(cy[4])),
      };
    }
  }

  // Two-month same-year range: "20 February–07 March 2027" or "21 Apr–02 May"
  const twoMonthRe = new RegExp(
    `\\b(\\d{1,2})\\s+${monthPat}\\s*[–\\-]\\s*(\\d{1,2})\\s+${monthPat}(?:\\s+(20\\d{2}))?\\b`,
    "i"
  );
  const tm = cleaned.match(twoMonthRe);
  if (tm) {
    const m1 = MONTH_NUM[tm[2]!.toLowerCase()];
    const m2 = MONTH_NUM[tm[4]!.toLowerCase()];
    const yr = tm[5] ? Number(tm[5]) : defaultYear;
    if (m1 && m2 && yr) {
      const endYear = m2 < m1 ? yr + 1 : yr;
      return {
        year: yr,
        start: isoDate(yr, m1, Number(tm[1])),
        end: isoDate(endYear, m2, Number(tm[3])),
      };
    }
  }

  // Single-month range: "02–09 January 2027" or "07–08 Feb"
  const rangeSameMonthRe = new RegExp(
    `\\b(\\d{1,2})\\s*[–\\-]\\s*(\\d{1,2})\\s+${monthPat}(?:\\s+(20\\d{2}))?\\b`,
    "i"
  );
  const rs = cleaned.match(rangeSameMonthRe);
  if (rs) {
    const m = MONTH_NUM[rs[3]!.toLowerCase()];
    const yr = rs[4] ? Number(rs[4]) : defaultYear;
    if (m && yr) {
      return {
        year: yr,
        start: isoDate(yr, m, Number(rs[1])),
        end: isoDate(yr, m, Number(rs[2])),
      };
    }
  }

  // Single date: "14 Jan" or "14 January 2027"
  const singleRe = new RegExp(
    `\\b(\\d{1,2})\\s+${monthPat}(?:\\s+(20\\d{2}))?\\b`,
    "i"
  );
  const sr = cleaned.match(singleRe);
  if (sr) {
    const m = MONTH_NUM[sr[2]!.toLowerCase()];
    const yr = sr[3] ? Number(sr[3]) : defaultYear;
    if (m && yr) {
      const d = isoDate(yr, m, Number(sr[1]));
      return { year: yr, start: d, end: d };
    }
  }

  return null;
}

function extractFirstUrl(text: string): string | null {
  const m = text.match(/https?:\/\/[^\s)>,]+/i);
  return m ? m[0].replace(/[.,;]+$/, "") : null;
}

const INDIA_STATE_BY_NAME = new Map<string, { code: string; name: string }>(
  INDIA_STATES_AND_UTS.map((s) => [s.name.toLowerCase(), s])
);

function resolveV4Geo(args: {
  section: string;
  heading: string;
  eventId?: string;
  locationText?: string;
  adminNote?: string;
}): GeoContext {
  const { section, heading, eventId, locationText, adminNote } = args;

  // Enforce Panama Herrera administrative note
  if (
    eventId === "PAN-HER-OCU-MANITO" ||
    /manito\s+ocue/i.test(`${heading} ${locationText ?? ""}`)
  ) {
    return withGeo("PA", {
      admin1Code: "PA-6",
      stateOrProvince: "Herrera",
      district: "Ocú",
      locality: "Ocú",
    });
  }

  if (section === "U4" || eventId?.startsWith("IND-")) {
    const headParts = heading.split(/\s+[—–]\s+/);
    const stateCandidate = (headParts[0] ?? "").trim().toLowerCase();
    const stateHit = INDIA_STATE_BY_NAME.get(stateCandidate);
    const rightPart = (headParts[1] ?? "").trim();
    const slashParts = rightPart.split("/").map((p) => p.trim());
    const districtRaw = (slashParts[0] ?? "")
      .replace(/\s+districts?$/i, "")
      .replace(/\s+&\s+/g, " and ")
      .trim();
    const locFirst = (locationText ?? "")
      .split(";")[0]!
      .split(",")[0]!
      .trim();
    const normalizeHeadingCase = (s: string) =>
      s && s === s.toUpperCase() ? titleCaseHeading(s) : s;
    const locality = slashParts[1]
      ? normalizeHeadingCase(slashParts[1])
      : locFirst || null;
    return withGeo("IN", {
      admin1Code: stateHit?.code ?? null,
      stateOrProvince: stateHit?.name ?? (headParts[0] ? normalizeHeadingCase(headParts[0].trim()) : null),
      district: districtRaw ? normalizeHeadingCase(districtRaw) : null,
      locality,
    });
  }

  const prefix3 = eventId?.split("-")[0]?.toUpperCase() ?? "";
  let countryCode = ISO3_TO_ISO2[prefix3] ?? null;
  const headingParts = heading.split(/\s+[—–]\s+/);
  if (!countryCode && headingParts[0]) {
    countryCode = resolveCountryCode(headingParts[0].trim());
  }
  if (!countryCode && locationText) {
    countryCode = resolveCountryFromText(locationText);
  }

  let stateOrProvince: string | null = null;
  let admin1Code: string | null = null;
  let district: string | null = null;
  let locality: string | null = null;

  const locMain = (locationText ?? "").split(";")[0]!.trim();

  if (eventId === "BEN-OUI-VODUNDAYS") {
    admin1Code = "BJ-AQ";
    stateOrProvince = "Atlantique Department";
    locality = "Ouidah";
  } else if (eventId === "SEN-TOU-GRANDMAGAL") {
    admin1Code = "SN-DB";
    stateOrProvince = "Diourbel Region";
    locality = "Touba";
  } else if (eventId === "SEN-DAK-DAKART" || eventId === "SEN-DAK-DAKART-2026") {
    admin1Code = "SN-DK";
    stateOrProvince = "Dakar";
    locality = "Dakar";
  } else if (eventId === "DZA-DJN-SEBEIBA") {
    admin1Code = "DZ-56";
    stateOrProvince = "Djanet / Illizi Province";
    locality = "Djanet";
  } else if (eventId === "ETH-SID-FICHEE") {
    admin1Code = "ET-SI";
    stateOrProvince = "Sidama Region";
  } else if (countryCode === "PG" && locMain) {
    const segs = locMain
      .replace(/\.$/, "")
      .split(",")
      .map((s) => s.replace(/\.$/, "").trim())
      .filter(Boolean);
    if (segs.length >= 2) {
      locality = segs[0] ?? null;
      stateOrProvince = segs[1] ?? null;
    } else if (segs.length === 1) {
      const sl = segs[0]!.split("/").map((s) => s.replace(/\.$/, "").trim());
      stateOrProvince = sl[0] ?? null;
      locality = sl[1] ?? null;
    }
  } else if (eventId === "BGD-GAZ-BISHWA-IJTEMA") {
    admin1Code = "BD-C";
    stateOrProvince = "Dhaka Division";
    district = "Gazipur";
    locality = "Tongi";
  } else if (eventId === "NPL-LAL-RATO-MACHINDRANATH") {
    admin1Code = "NP-P3";
    stateOrProvince = "Bagmati Province";
    district = "Lalitpur";
    locality = "Lalitpur (Patan)";
  } else if (eventId === "BTN-PARO-TSHECHU") {
    admin1Code = "BT-11";
    stateOrProvince = "Paro";
    locality = "Rinpung Dzong, Paro";
  } else if (eventId === "BTN-THIMPHU-TSHECHU") {
    admin1Code = "BT-15";
    stateOrProvince = "Thimphu";
    locality = "Tashichho Dzong, Thimphu";
  } else if (eventId === "MNG-BAYAN-EAGLE") {
    admin1Code = "MN-071";
    stateOrProvince = "Bayan-Ölgii";
    locality = "Ölgii";
  } else if (eventId === "TWN-MIAO-LANTERN-2027") {
    admin1Code = "TW-MIA";
    stateOrProvince = "Miaoli County";
    locality = "Zhunan / Toufen (HSR Miaoli Station area)";
  } else if (eventId === "TWN-TNN-YANSHUI-BEEHIVE-2027") {
    admin1Code = "TW-TNN";
    stateOrProvince = "Tainan City";
    district = "Yanshui District";
    locality = "Yanshui Wu Miao Temple";
  } else if (eventId === "IDN-BALI-ARTS-FESTIVAL") {
    admin1Code = "ID-BA";
    stateOrProvince = "Bali";
    locality = "Denpasar";
  } else if (headingParts.length >= 2) {
    const subParts = headingParts[1]!.split("/").map((s) => s.trim());
    const normalizeHeadingCase = (s: string) =>
      s && s === s.toUpperCase() ? titleCaseHeading(s) : s;
    const p0 = normalizeHeadingCase(subParts[0] ?? "");
    const p1 = normalizeHeadingCase(subParts[1] ?? "");
    if (/department|province|region|state|county/i.test(p0)) {
      stateOrProvince = p0;
      locality = p1 || null;
    } else {
      locality = p0 || null;
      stateOrProvince = p1 || null;
    }
  }

  if (adminNote && /Herrera/i.test(adminNote) && countryCode === "PA") {
    admin1Code = "PA-6";
    stateOrProvince = "Herrera";
  }

  return withGeo(countryCode, {
    admin1Code,
    stateOrProvince,
    district,
    locality,
  });
}

function makeV4Record(args: {
  section: string;
  geo: GeoContext;
  titleRaw: string;
  dateRule: string;
  description: string;
  raw: string;
  notes?: string | null;
  sourceUrl?: string | null;
  eventKeyOverride?: string;
  canonicalOverride?: string;
  alternateNames?: string[];
  categoryOverride?: ReturnType<typeof classifyCategory>;
  calendarSystemOverride?: string;
  instancesOverride?: ComputedAnnualInstance[];
}): ParsedEncyclopediaRecord | null {
  const cleanedTitle = cleanTitle(args.canonicalOverride ?? args.titleRaw);
  if (!cleanedTitle || !isAcceptableTitle(cleanedTitle, args.raw)) return null;
  const { canonical, aliases } = splitAliases(cleanedTitle);
  if (canonical.length > 120) return null;

  const aliasKey = resolveV4ExistingAliasKey(canonical);
  const dateRule =
    args.dateRule.replace(/\s+/g, " ").trim() || "Variable / organizer-announced";
  const description = args.description.replace(/\s+/g, " ").trim() || canonical;
  const cls =
    args.categoryOverride ?? classifyCategory(args.section, canonical, description);
  const calendarSystem =
    args.calendarSystemOverride ??
    inferCalendarSystem(canonical, `${dateRule} ${description}`);
  const instances =
    args.instancesOverride ??
    computeAnnualInstancesForRule({
      canonicalName: canonical,
      dateRule,
      calendarSystem,
    });

  const alternateNames = Array.from(
    new Set([...aliases, ...(args.alternateNames ?? [])].filter(Boolean))
  );
  const eventKey =
    aliasKey ??
    args.eventKeyOverride ??
    normalizeSlugKey([
      args.geo.countryCode || "global",
      args.geo.admin1Code,
      args.geo.district,
      canonical,
    ]);
  if (!eventKey) return null;

  return {
    event_key: eventKey,
    canonical_name: canonical,
    local_name: null,
    alternate_names: alternateNames,
    description,
    country_code: args.geo.countryCode,
    admin1_code: args.geo.admin1Code,
    state_or_province: args.geo.stateOrProvince,
    district_or_county: args.geo.district,
    locality: args.geo.locality,
    time_zone: COUNTRY_TIMEZONES[args.geo.countryCode ?? ""] ?? "UTC",
    calendar_system: calendarSystem,
    date_rule: dateRule.slice(0, 400),
    category_slug: cls.category_slug,
    official_status: cls.official_status,
    holiday_scope: cls.holiday_scope,
    event_type: cls.event_type,
    source_volume: "V4",
    source_section: args.section,
    raw_source_text: args.raw.slice(0, 2000),
    notes: args.notes ?? null,
    source_url: args.sourceUrl ?? null,
    instances,
  };
}

function classifyV4EventBlock(
  section: string,
  eventId: string | undefined,
  canonical: string,
  typeText: string,
  statusText: string,
  geo: GeoContext
): ReturnType<typeof classifyCategory> {
  const full = `${canonical} ${typeText} ${statusText}`.toLowerCase();
  if (eventId === "LAO-PI-MAI" || /public holiday/i.test(typeText)) {
    return {
      category_slug: "national_holiday",
      official_status: "PUBLIC_HOLIDAY",
      holiday_scope: "national",
      event_type: "PUBLIC_HOLIDAY",
    };
  }
  if (/\[sport\]|sporting competition|marathon|race/i.test(full) && !/boat race/i.test(full)) {
    return {
      category_slug: "sports_event",
      official_status: "RECURRING_ORGANIZER_SERIES",
      holiday_scope: "none",
      event_type: "SPORT_EVENT",
    };
  }
  if (/\[rel\.\]|religious|pilgrimage|islamic|buddhist|catholic|holy week|theyyam|ambubachi/i.test(full)) {
    return {
      category_slug: "religious_festival",
      official_status: statusText.includes("[OFFICIAL]")
        ? "OFFICIAL_RECOGNIZED"
        : "TRADITIONAL_COMMUNITY_EVENT",
      holiday_scope: "none",
      event_type: "RELIGIOUS_OBSERVANCE",
    };
  }
  if (/\[fair\]|crafts mela|crafts fair|exhibition|biennale|lantern festival/i.test(full)) {
    return {
      category_slug: "arts_trade",
      official_status: statusText.includes("[OFFICIAL]")
        ? "OFFICIAL_RECOGNIZED"
        : "TRADITIONAL_COMMUNITY_EVENT",
      holiday_scope: "none",
      event_type: "CULTURAL_FESTIVAL",
    };
  }
  if (geo.district || section === "U4" || section === "U3") {
    return {
      category_slug: "district_festival",
      official_status: statusText.includes("[OFFICIAL]")
        ? "OFFICIAL_RECOGNIZED"
        : "TRADITIONAL_COMMUNITY_EVENT",
      holiday_scope: geo.district ? "district" : "none",
      event_type: "REGIONAL_EVENT",
    };
  }
  return {
    category_slug: "cultural_festival",
    official_status: statusText.includes("[OFFICIAL]")
      ? "OFFICIAL_RECOGNIZED"
      : "TRADITIONAL_COMMUNITY_EVENT",
    holiday_scope: "none",
    event_type: "CULTURAL_FESTIVAL",
  };
}

function buildRecordFromV4Block(
  blockLines: string[],
  heading: string,
  section: string
): ParsedEncyclopediaRecord | null {
  const fields: Record<string, string> = {};
  let currentKey = "";
  const fieldKeyRe =
    /^(EVENT ID|Event family|Event|Date rule|Dates|Date|Usual window|Location|Administrative note|Type|Status|2027 instance|2026 edition detail|Description|Date verification|Verification|Source-quality note|Source|Additional official event information|Additional host-county announcement|Official Nepal Tourism Board description|Local detail|Official tourism event source[^\n:]*)\s*:\s*(.*)$/i;

  for (const rawLine of blockLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const m = trimmed.match(fieldKeyRe);
    if (m) {
      currentKey = m[1]!.toLowerCase();
      fields[currentKey] = (m[2] ?? "").trim();
    } else if (currentKey) {
      fields[currentKey] = `${fields[currentKey] ?? ""} ${trimmed}`.trim();
    }
  }

  const eventId = fields["event id"]?.trim();
  const titleRaw = (fields["event"] ?? fields["event family"] ?? "").trim();
  if (!titleRaw) return null;

  const titleNoTrail = titleRaw.replace(/\.$/, "").trim();
  const dateRuleRaw = (
    fields["date rule"] ??
    fields["date"] ??
    fields["dates"] ??
    fields["usual window"] ??
    "Variable / organizer-announced"
  )
    .replace(/\.$/, "")
    .trim();

  const locationText = fields["location"] ?? "";
  const adminNote = fields["administrative note"] ?? "";
  const geo = resolveV4Geo({
    section,
    heading,
    eventId,
    locationText,
    adminNote,
  });

  const typeText = fields["type"] ?? "";
  const statusText = fields["status"] ?? "";
  const descParts = [
    fields["description"],
    fields["local detail"],
    adminNote,
    fields["source-quality note"],
    fields["type"] ? `Type: ${stripTags(fields["type"])}` : undefined,
  ].filter(Boolean);
  const description = descParts.join(" ").trim() || titleNoTrail;

  const urlSource = [
    fields["source"],
    fields["verification"],
    fields["date verification"],
    fields["additional official event information"],
    fields["additional host-county announcement"],
    fields["official nepal tourism board description"],
  ]
    .filter(Boolean)
    .join(" ");
  const sourceUrl =
    extractFirstUrl(urlSource) ??
    (eventId?.startsWith("PNG-")
      ? "https://papuanewguinea.travel/events/"
      : null);

  const calSys = inferCalendarSystem(titleNoTrail, `${dateRuleRaw} ${description}`);
  const cls = classifyV4EventBlock(
    section,
    eventId,
    titleNoTrail,
    typeText,
    statusText,
    geo
  );

  // Determine exact/annual instances carefully
  let instancesOverride: ComputedAnnualInstance[] | undefined;

  if (eventId === "SEN-DAK-DAKART") {
    // Biennial parent record: V4 instructs not to invent future edition dates.
    instancesOverride = [];
  } else if (
    eventId === "TWN-MIAO-LANTERN-2027" ||
    eventId === "TWN-TNN-YANSHUI-BEEHIVE-2027"
  ) {
    const span2027 = parseExplicitYearSpan(dateRuleRaw, 2027);
    if (span2027) {
      instancesOverride = [
        {
          calendar_year: span2027.year,
          local_start_date: span2027.start,
          local_end_date: span2027.end,
          confirmation_status: "confirmed",
          calculation_method: "v4_official_2027",
          sunset_start: false,
          notes: "Published 2027 official Taiwan Tourism Administration listing",
        },
      ];
    }
  } else {
    // Check for explicit 2027 instance or 2026 edition detail
    const inst2027Text = fields["2027 instance"];
    const inst2026Text = fields["2026 edition detail"];
    if (inst2027Text || inst2026Text) {
      let ruleForGeneral = dateRuleRaw;
      if (eventId === "BEN-OUI-VODUNDAYS") {
        // Keep historic multi-year January window without asserting 2027's 8-day expansion for every year.
        ruleForGeneral = "January";
      }
      const baseInstances = computeAnnualInstancesForRule({
        canonicalName: titleNoTrail,
        dateRule: ruleForGeneral,
        calendarSystem: calSys,
      });
      if (inst2027Text) {
        const span = parseExplicitYearSpan(inst2027Text, 2027);
        if (span) {
          instancesOverride = baseInstances
            .filter((i) => i.calendar_year !== span.year)
            .concat({
              calendar_year: span.year,
              local_start_date: span.start,
              local_end_date: span.end,
              confirmation_status: "confirmed",
              calculation_method: "v4_official_2027",
              sunset_start: false,
              notes: inst2027Text.slice(0, 260),
            })
            .sort((a, b) => a.calendar_year - b.calendar_year);
        }
      }
      if (inst2026Text) {
        const span = parseExplicitYearSpan(inst2026Text, 2026);
        if (span) {
          const list = instancesOverride ?? baseInstances;
          instancesOverride = list
            .filter((i) => i.calendar_year !== span.year)
            .concat({
              calendar_year: span.year,
              local_start_date: span.start,
              local_end_date: span.end,
              confirmation_status: "confirmed",
              calculation_method: "v4_historical_2026",
              sunset_start: false,
              notes: inst2026Text.slice(0, 260),
            })
            .sort((a, b) => a.calendar_year - b.calendar_year);
        }
      }
    } else if (/14\s*[–-]\s*16\s*april/i.test(dateRuleRaw)) {
      instancesOverride = computeAnnualInstancesForRule({
        canonicalName: titleNoTrail,
        dateRule: "14–16 April",
        calendarSystem: "gregorian",
      });
    } else if (/holy week/i.test(dateRuleRaw)) {
      // Palm Sunday through Easter Sunday (Western computus).
      instancesOverride = computeAnnualInstancesForRule({
        canonicalName: titleNoTrail,
        dateRule: "Easter Sunday",
        calendarSystem: "christian",
      }).map((inst) => ({
        ...inst,
        local_end_date: addDaysIso(inst.local_start_date, 7),
        notes: "Palm Sunday to Easter Sunday (Western computus)",
      }));
    } else if (/before\s+holi/i.test(dateRuleRaw)) {
      instancesOverride = computeAnnualInstancesForRule({
        canonicalName: titleNoTrail,
        dateRule: "March",
        calendarSystem: "hindu_lunisolar",
      });
    } else if (/poush/i.test(dateRuleRaw)) {
      instancesOverride = computeAnnualInstancesForRule({
        canonicalName: titleNoTrail,
        dateRule: "December–January",
        calendarSystem: "hindu_lunisolar",
      });
    } else if (/shravan|ashwin/i.test(dateRuleRaw)) {
      instancesOverride = computeAnnualInstancesForRule({
        canonicalName: titleNoTrail,
        dateRule: "August–October",
        calendarSystem: "hindu_lunisolar",
      });
    } else if (/Malayalam|Uthrittathi|Chingam/i.test(dateRuleRaw)) {
      instancesOverride = computeAnnualInstancesForRule({
        canonicalName: titleNoTrail,
        dateRule: "August–September",
        calendarSystem: "hindu_lunisolar",
      });
    }
  }

  const alternateNames: string[] = [];
  if (eventId) {
    alternateNames.push(eventId);
  }
  const canonicalSlashParts = titleNoTrail.split(/\s+\/\s+/).map((p) => p.trim());
  const canonicalMain = canonicalSlashParts[0] ?? titleNoTrail;
  for (const alt of canonicalSlashParts.slice(1)) {
    if (alt) alternateNames.push(alt);
  }

  const notes = [
    eventId ? `Encyclopedia ID: ${eventId}` : null,
    adminNote || null,
    fields["status"] ? `Status: ${fields["status"]}` : null,
  ]
    .filter(Boolean)
    .join(" | ");

  // Ensure Panama U3 blocks share a canonical key so they merge seamlessly
  const eventKeyOverride =
    eventId === "PAN-HER-OCU-MANITO" ||
    /manito\s+ocue/i.test(canonicalMain)
      ? "pa-herrera-festival-nacional-del-manito-ocueno"
      : undefined;

  return makeV4Record({
    section,
    geo,
    titleRaw: canonicalMain,
    dateRule: dateRuleRaw,
    description,
    raw: blockLines.join("\n"),
    notes: notes || null,
    sourceUrl,
    canonicalOverride: canonicalMain,
    alternateNames,
    categoryOverride: cls,
    calendarSystemOverride: calSys,
    instancesOverride,
    eventKeyOverride,
  });
}

function splitU5SeriesNames(leftRaw: string): string[] {
  const left = leftRaw.trim();
  if (/marathons$/i.test(left)) {
    // "Boston, London, Berlin, Chicago, New York City and Tokyo marathons"
    const body = left.replace(/\s+marathons$/i, "");
    return body
      .split(/,\s*|\s+and\s+/i)
      .map((city) => city.trim())
      .filter(Boolean)
      .map((city) => `${city} Marathon`);
  }
  if (/franchise leagues$/i.test(left)) {
    // "Big Bash League, Pakistan Super League, Bangladesh Premier League, Caribbean Premier League, SA20 and other franchise leagues"
    const body = left.replace(/\s+and\s+other\s+franchise\s+leagues$/i, "");
    return body
      .split(/,\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (/world aquatics championships/i.test(left)) {
    return left
      .replace(/,\s*and\s+|\s+and\s+/gi, ", ")
      .split(/,\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (left === "ATP Finals and WTA Finals") {
    return ["ATP Finals", "WTA Finals"];
  }
  if (left === "Farnborough International Airshow / Paris Air Show") {
    return ["Farnborough International Airshow", "Paris Air Show"];
  }
  if (left === "ICC Men's T20 World Cup and Women's T20 World Cup") {
    return ["ICC Men's T20 World Cup"];
  }
  return [left];
}

function parseV4U5Bullet(bulletText: string): ParsedEncyclopediaRecord[] {
  const cleaned = stripTags(bulletText.replace(/^•\s*/, ""))
    .replace(/\s+/g, " ")
    .trim();
  const dash = cleaned.match(/^(.{2,220}?)\s+[—–]\s+(.+)$/);
  if (!dash) return [];
  const left = dash[1]!.trim();
  const right = dash[2]!.trim();

  const names = splitU5SeriesNames(left);
  const monthWindowMatch = right.match(
    /\b(?:usually|generally|typically|normally)\s+(?:late\s+|early\s+)?((?:January|February|March|April|May|June|July|August|September|October|November|December)(?:\s*[–\-/]\s*(?:late\s+|early\s+)?(?:January|February|March|April|May|June|July|August|September|October|November|December))?|spring|summer|autumn|winter)\b/i
  );
  const hasExplicitMonth =
    /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/i.test(
      right
    ) || Boolean(monthWindowMatch);
  const isVariable =
    !hasExplicitMonth ||
    /\b(?:quadrennial|biennial|triennial|irregular|multi-year|every\s+(?:four|two|three|five)|host\s+(?:city|country|geography|dates)\s+(?:changes?|may|vary)|varies|organizer-controlled|annual\s+(?:season|multi-round)|rotation|alternating|summer\/winter)\b/i.test(
      right
    );

  const dateRule = monthWindowMatch?.[1]
    ? monthWindowMatch[1].replace(/\s+/g, " ").trim()
    : isVariable
      ? "Recurring organizer-scheduled series"
      : (extractDateRule(right)?.rule ?? "Variable / organizer-announced");

  const out: ParsedEncyclopediaRecord[] = [];
  for (const name of names) {
    // Preserve lowercase brand names such as "documenta, Kassel" while
    // presenting a sentence-case title that passes title validation.
    const displayName = /^[a-z]/.test(name)
      ? name.charAt(0).toUpperCase() + name.slice(1)
      : name;
    const cleanSeriesName = cleanTitle(displayName);
    if (!cleanSeriesName) continue;
    const isSeriesNoDate = isVariable && !monthWindowMatch;
    const rec = makeV4Record({
      section: "U5",
      geo: emptyGeo(null),
      titleRaw: cleanSeriesName,
      dateRule,
      description: `${cleanSeriesName}: ${right}`,
      raw: cleaned,
      notes: "Volume IV U5 recurring event family; confirm specific edition dates with governing organizer.",
      instancesOverride: isSeriesNoDate
        ? []
        : computeAnnualInstancesForRule({
            canonicalName: cleanSeriesName,
            dateRule,
            calendarSystem: "gregorian",
          }),
    });
    if (rec) out.push(rec);
  }
  return out;
}

function parseV4U6PipeLine(line: string): ParsedEncyclopediaRecord | null {
  const collapsed = line.replace(/\s+/g, " ").trim();
  const pipeIdx = collapsed.indexOf("|");
  if (pipeIdx <= 0) return null;
  const left = collapsed.slice(0, pipeIdx).trim();
  const right = collapsed.slice(pipeIdx + 1).trim();
  if (!left || !right) return null;

  const span = parseExplicitYearSpan(left, 2027);
  if (!span) return null;

  const [titlePart, ...descParts] = right.split(/\s+[—–]\s+/);
  const rawHead = (titlePart ?? right)
    .split(/;| appears on | window in | in many | in Western | in several /i)[0] ?? "";
  let titleClean = cleanTitle(rawHead).replace(/\s*\(2027\)\s*$/i, "").trim();
  if (/vesak\/buddha day range/i.test(titleClean)) {
    titleClean = "Vesak / Buddha Day (Alternative Range)";
  }
  if (!titleClean) return null;

  const description = descParts.join(" — ").trim() || right;
  const sunsetStart = /sunset|sundown/i.test(`${left} ${right}`);
  const calSys = inferCalendarSystem(titleClean, `${left} ${right}`);

  // Keep U6 2027 indicative multi-faith cross-check distinct from confirmed calendars
  const key = normalizeSlugKey(["global", "u6-2027", titleClean]);

  return makeV4Record({
    section: "U6",
    geo: emptyGeo(null),
    titleRaw: titleClean,
    dateRule: `${left} (2027 indicative cross-check)`,
    description,
    raw: collapsed,
    notes:
      "2027 multi-faith institutional cross-check entry (Stanford/Princeton/MSU/Xavier/HDSB). Indicative only; verify with local religious authority.",
    sourceUrl: "https://orsl.stanford.edu/religious-calendar",
    categoryOverride: {
      category_slug: "religious_festival",
      official_status: "CROSS_CHECK_INDICATIVE",
      holiday_scope: "none",
      event_type: "RELIGIOUS_OBSERVANCE",
    },
    calendarSystemOverride: calSys,
    eventKeyOverride: key,
    instancesOverride: [
      {
        calendar_year: span.year,
        local_start_date: span.start,
        local_end_date: span.end,
        confirmation_status: "provisional",
        calculation_method: "v4_2027_crosscheck",
        sunset_start: sunsetStart,
        notes: `${left} (indicative 2027 multi-faith cross-check)`,
      },
    ],
  });
}

function parseV4SectionTLine(line: string): ParsedEncyclopediaRecord | null {
  const collapsed = line.replace(/\s+/g, " ").trim();
  const pipeIdx = collapsed.indexOf("|");
  if (pipeIdx <= 0) return null;
  const left = collapsed.slice(0, pipeIdx).trim();
  const right = collapsed.slice(pipeIdx + 1).trim();
  if (!left || !right) return null;

  const [titlePart, ...descParts] = right.split(/\s+[—–]\s+/);
  const canonicalName = cleanTitle(stripTags(titlePart ?? right));
  const cls = classifyCategory("T", canonicalName, right);
  const calSys = inferCalendarSystem(canonicalName, `${left} ${right}`);

  return makeV4Record({
    section: "T",
    geo: emptyGeo(null),
    titleRaw: canonicalName,
    dateRule: left,
    description: descParts.join(" — ").trim() || right,
    raw: collapsed,
    notes: "United Nations / UNESCO international observance day (Volume IV Section T).",
    sourceUrl: "https://www.un.org/observances/list-days-weeks",
    categoryOverride: cls,
    calendarSystemOverride: calSys,
  });
}

export function parseVolume4Content(content: string): ParsedEncyclopediaRecord[] {
  const lines = content.split(/\r?\n/);
  const records: ParsedEncyclopediaRecord[] = [];

  let currentSection = "";
  let currentGeoHeading = "";

  // Section T state
  let tBuffer = "";
  let inSectionTSkip = false;

  // Section U1-U4 block state
  let activeBlockLines: string[] = [];
  let activeBlockHeading = "";

  // Section U5 bullet state
  let u5Bullet = "";
  let inU5Skip = false;

  // Section U6 pipe state
  let u6Buffer = "";
  let inU6Notes = false;

  // Section V state
  let vHeading = "";
  let vLines: string[] = [];

  const flushT = () => {
    if (tBuffer.trim()) {
      const rec = parseV4SectionTLine(tBuffer);
      if (rec) records.push(rec);
    }
    tBuffer = "";
  };

  const flushBlock = () => {
    if (activeBlockLines.length > 0) {
      const rec = buildRecordFromV4Block(
        activeBlockLines,
        activeBlockHeading || currentGeoHeading,
        currentSection
      );
      if (rec) records.push(rec);
    }
    activeBlockLines = [];
    activeBlockHeading = "";
  };

  const flushU5 = () => {
    if (u5Bullet.trim()) {
      for (const rec of parseV4U5Bullet(u5Bullet)) {
        records.push(rec);
      }
    }
    u5Bullet = "";
  };

  const flushU6 = () => {
    if (u6Buffer.trim()) {
      const rec = parseV4U6PipeLine(u6Buffer);
      if (rec) records.push(rec);
    }
    u6Buffer = "";
  };

  const flushV = () => {
    if (!vHeading || vLines.length === 0) {
      vHeading = "";
      vLines = [];
      return;
    }
    const joined = vLines.join(" ").replace(/\s+/g, " ").trim();
    if (/PAPUA NEW GUINEA/i.test(vHeading)) {
      vHeading = "";
      vLines = [];
      return;
    }

    if (/SEN-DAK-DAKART-2026/i.test(joined) || /BIENNALE INSTANCE/i.test(vHeading)) {
      const rec = buildRecordFromV4Block(
        ["Event: Dakar Biennale / Dak'Art (2026 Edition)", ...vLines],
        "SENEGAL — DAKAR REGION",
        "V"
      );
      if (rec) {
        const span = parseExplicitYearSpan(joined, 2026);
        rec.event_key = "sen-dak-dakart-2026";
        rec.canonical_name = "Dakar Biennale / Dak'Art (2026 Edition)";
        if (span) {
          rec.instances = [
            {
              calendar_year: 2026,
              local_start_date: span.start,
              local_end_date: span.end,
              confirmation_status: "confirmed",
              calculation_method: "v4_historical_2026",
              sunset_start: false,
              notes: "Official 2026 Dak'Art edition (historical as of 23 Dec 2026)",
            },
          ];
        }
        records.push(rec);
      }
    } else {
      const span = parseExplicitYearSpan(joined, 2027);
      if (span) {
        let title = vHeading.replace(/\s+\d{4}$/, "").trim();
        let geo = emptyGeo(null);
        if (/VODUN DAYS/i.test(vHeading)) {
          title = "Vodun Days";
          geo = withGeo("BJ", {
            admin1Code: "BJ-AQ",
            stateOrProvince: "Atlantique Department",
            locality: "Ouidah",
          });
        } else if (/TAIWAN LANTERN FESTIVAL/i.test(vHeading)) {
          title = "2027 Taiwan Lantern Festival";
          geo = withGeo("TW", {
            admin1Code: "TW-MIA",
            stateOrProvince: "Miaoli County",
            locality: "Zhunan / Toufen (HSR Miaoli Station area)",
          });
        } else if (/YANSHUI BEEHIVE/i.test(vHeading)) {
          title = "Yanshui Beehive Fireworks Festival";
          geo = withGeo("TW", {
            admin1Code: "TW-TNN",
            stateOrProvince: "Tainan City",
            district: "Yanshui District",
            locality: "Yanshui Wu Miao Temple",
          });
        }
        const rec = makeV4Record({
          section: "V",
          geo,
          titleRaw: title,
          dateRule: `${span.start} to ${span.end}`,
          description: joined,
          raw: `${vHeading}\n${vLines.join("\n")}`,
          sourceUrl: extractFirstUrl(joined),
          instancesOverride: [
            {
              calendar_year: span.year,
              local_start_date: span.start,
              local_end_date: span.end,
              confirmation_status: "confirmed",
              calculation_method: "v4_official_2027",
              sunset_start: false,
              notes: "Verified year-specific instance (Volume IV Section V)",
            },
          ],
        });
        if (rec) records.push(rec);
      }
    }

    vHeading = "";
    vLines = [];
  };

  const flushSectionBuffers = () => {
    flushT();
    flushBlock();
    flushU5();
    flushU6();
    flushV();
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (/^={10,}$/.test(trimmed)) {
      continue;
    }

    const secMatch = trimmed.match(/^SECTION\s+([T-Z])\b/i);
    if (secMatch) {
      flushSectionBuffers();
      currentSection = secMatch[1]!.toUpperCase();
      currentGeoHeading = "";
      inSectionTSkip = false;
      inU5Skip = false;
      inU6Notes = false;
      continue;
    }

    const subMatch = trimmed.match(/^(U[1-6])\.\s+/);
    if (subMatch) {
      flushSectionBuffers();
      currentSection = subMatch[1]!.toUpperCase();
      currentGeoHeading = "";
      inU5Skip = false;
      inU6Notes = false;
      continue;
    }

    if (!currentSection || ["W", "X", "Y", "Z"].includes(currentSection)) {
      continue;
    }

    if (/^-{10,}$/.test(trimmed)) {
      continue;
    }

    if (currentSection === "T") {
      if (!trimmed) {
        flushT();
        continue;
      }
      if (/^Classification note:/i.test(trimmed)) {
        flushT();
        inSectionTSkip = true;
        continue;
      }
      if (inSectionTSkip) continue;
      if (trimmed.includes("|")) {
        flushT();
        tBuffer = trimmed;
      } else if (tBuffer) {
        tBuffer += ` ${trimmed}`;
      }
      continue;
    }

    if (/^U[1-4]$/.test(currentSection)) {
      if (!trimmed) {
        flushBlock();
        continue;
      }
      if (/^EVENT ID:/i.test(trimmed)) {
        flushBlock();
        activeBlockHeading = currentGeoHeading;
        activeBlockLines = [trimmed];
        continue;
      }
      if (/^(Event family|Event)\s*:/i.test(trimmed) && activeBlockLines.length === 0) {
        activeBlockHeading = currentGeoHeading;
        activeBlockLines = [trimmed];
        continue;
      }
      // Check if this is an ALL-CAPS / Country-Region heading line (includes em/en dash separators)
      if (
        !activeBlockLines.length &&
        /^[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÿ0-9 /&'’(),—–.-]{3,115}$/.test(trimmed) &&
        !/^(?:Official|Source|Additional|These|Only|CENTRAL AMERICA — MUNICIPALITY)/i.test(trimmed) &&
        (trimmed.includes("—") || /^[A-ZÀ-ÖØ-Þ\s—–/,'()-]+$/.test(trimmed))
      ) {
        currentGeoHeading = trimmed;
        continue;
      }
      if (activeBlockLines.length > 0) {
        activeBlockLines.push(trimmed);
      }
      continue;
    }

    if (currentSection === "U5") {
      if (/^IMPORTANT:/i.test(trimmed)) {
        flushU5();
        inU5Skip = true;
        continue;
      }
      if (inU5Skip) {
        if (!trimmed) inU5Skip = false;
        continue;
      }
      if (!trimmed) {
        flushU5();
        continue;
      }
      if (trimmed.startsWith("•")) {
        flushU5();
        u5Bullet = trimmed;
      } else if (u5Bullet) {
        u5Bullet += ` ${trimmed}`;
      }
      continue;
    }

    if (currentSection === "U6") {
      if (/^(2027 SOURCE COMPARISON NOTES|Sources:)/i.test(trimmed)) {
        flushU6();
        inU6Notes = true;
        continue;
      }
      if (inU6Notes) continue;
      if (!trimmed) {
        flushU6();
        continue;
      }
      if (trimmed.includes("|")) {
        flushU6();
        u6Buffer = trimmed;
      } else if (u6Buffer) {
        u6Buffer += ` ${trimmed}`;
      }
      continue;
    }

    if (currentSection === "V") {
      if (!trimmed) {
        if (vLines.length > 0 && /PAPUA NEW GUINEA/i.test(vHeading)) {
          flushV();
        }
        continue;
      }
      if (
        trimmed.includes("—") &&
        /^[A-ZÀ-ÖØ-Þ0-9 /&'’().—–-]{6,120}$/.test(trimmed) &&
        !/^(?:Status|Source|Sources|Dates|Location|EVENT ID)\s*:/i.test(trimmed) &&
        !trimmed.includes("|")
      ) {
        flushV();
        vHeading = trimmed;
        continue;
      }
      if (vHeading) {
        vLines.push(trimmed);
      }
    }
  }

  flushSectionBuffers();
  return records;
}

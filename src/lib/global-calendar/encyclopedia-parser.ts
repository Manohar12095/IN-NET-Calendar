import fs from "node:fs";
import path from "node:path";
import {
  computeAnnualInstancesForRule,
  inferCalendarSystem,
  type ComputedAnnualInstance,
} from "@/lib/global-calendar/date-systems";
import {
  resolveCountryCode,
  resolveCountryFromText,
  resolveCountryFromTextAll,
} from "@/lib/global-calendar/geography-seed";
import {
  COUNTRY_TIMEZONES,
  emptyGeo,
  geoForCountry,
  isHeadingLine,
  isSeparatorLine,
  isSkippedSection,
  resolveHeading,
  resolveV1FPlace,
  sectionResetGeo,
  withGeo,
  type GeoContext,
  type Volume,
} from "@/lib/global-calendar/encyclopedia-geo";
import {
  classifyCategory,
  cleanTitle,
  extractDateRule,
  firstClause,
  isAcceptableTitle,
  isDateLikeRule,
  isKoovagamFestivalName,
  isMetaClause,
  KOOVAGAM_EVENT_KEY,
  normalizeSlugKey,
  splitAliases,
  stripTags,
  titleFromRight,
  type DateRuleMatch,
} from "@/lib/global-calendar/encyclopedia-text";
import type {
  EncyclopediaParseSummary,
  EncyclopediaVolume,
  ParsedEncyclopediaRecord,
} from "@/lib/global-calendar/encyclopedia-types";
import { parseVolume4Content } from "@/lib/global-calendar/volume4-parser";

export type {
  EncyclopediaParseSummary,
  EncyclopediaVolume,
  ParsedEncyclopediaRecord,
} from "@/lib/global-calendar/encyclopedia-types";

const ENCYCLOPEDIA_FILES: Array<{ volume: Volume; filename: string }> = [
  { volume: "V1", filename: "World_Calendar_Events_Encyclopedia_V1.txt" },
  {
    volume: "V2",
    filename: "World_Calendar_Events_Encyclopedia_V2_NEW_CONTENT_ONLY.txt",
  },
  {
    volume: "V3",
    filename: "World_Calendar_Events_Encyclopedia_V3_NEW_CONTENT_ONLY.txt",
  },
  {
    volume: "V4",
    filename: "World_Calendar_Events_Encyclopedia_V4_NEW_CONTENT_ONLY.txt",
  },
];

const MONTH_ABBR: Record<string, string> = {
  jan: "Jan",
  january: "Jan",
  feb: "Feb",
  february: "Feb",
  mar: "Mar",
  march: "Mar",
  apr: "Apr",
  april: "Apr",
  may: "May",
  jun: "Jun",
  june: "Jun",
  jul: "Jul",
  july: "Jul",
  aug: "Aug",
  august: "Aug",
  sep: "Sep",
  sept: "Sep",
  september: "Sep",
  oct: "Oct",
  october: "Oct",
  nov: "Nov",
  november: "Nov",
  dec: "Dec",
  december: "Dec",
};

const MONTH_NUMBER: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

const MONTH_PREFIX_RE =
  /^(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER)\s*[—–-]\s*(.+)$/;

function monthTitleCase(upperMonth: string): string {
  return upperMonth.charAt(0).toUpperCase() + upperMonth.slice(1).toLowerCase();
}

function isValidIsoDate(iso: string): boolean {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return (
    dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
  );
}

interface MakeRecordArgs {
  volume: Volume;
  section: string;
  geo: GeoContext;
  titleRaw: string;
  dateRule: string;
  description: string;
  raw: string;
  notes?: string | null;
  sourceUrl?: string | null;
  categoryOverride?: ReturnType<typeof classifyCategory>;
  instancesOverride?: ComputedAnnualInstance[];
  calendarSystemOverride?: string;
  canonicalOverride?: string;
  alternateNames?: string[];
  eventKeyOverride?: string;
  officialStatusOverride?: string;
  holidayScopeOverride?: string;
  eventTypeOverride?: string;
  monthHint?: string | null;
}

const WEAK_RULE_RE =
  /^(?:lunar|lunar calendar|full moon|new moon|orthodox calendar|pawukon|movable|lunar\/seasonal|buddhist lunar(?: calendar| dates)?|islamic lunar(?: calendar)?|new year|christian computus)$/i;

function makeRecord(args: MakeRecordArgs): ParsedEncyclopediaRecord | null {
  const cleanedTitle = cleanTitle(args.canonicalOverride ?? args.titleRaw);
  if (!isAcceptableTitle(cleanedTitle, args.raw)) return null;
  const { canonical, aliases } = splitAliases(cleanedTitle);
  const dateRule =
    args.dateRule.replace(/\s+/g, " ").trim() || "Variable / organizer-announced";
  const description = args.description.replace(/\s+/g, " ").trim() || canonical;
  const cls = args.categoryOverride ?? classifyCategory(args.section, canonical, description);
  const holidayScope =
    args.holidayScopeOverride ??
    (cls.holiday_scope === "state" && args.geo.district ? "district" : cls.holiday_scope);
  const calendarSystem =
    args.calendarSystemOverride ??
    inferCalendarSystem(canonical, `${dateRule} ${description}`);
  let instances =
    args.instancesOverride ??
    computeAnnualInstancesForRule({
      canonicalName: canonical,
      dateRule,
      calendarSystem,
    });
  // When a movable/lunar rule cannot be computed exactly but the source places the
  // event inside a month paragraph (e.g. "APRIL — ... Ram Navami (lunar)"), fall back
  // to that month as an honest traditional window instead of leaving zero instances.
  if (
    !args.instancesOverride &&
    instances.length === 0 &&
    args.monthHint &&
    WEAK_RULE_RE.test(dateRule)
  ) {
    instances = computeAnnualInstancesForRule({
      canonicalName: canonical,
      dateRule: args.monthHint,
      calendarSystem,
    });
  }
  const alternateNames = Array.from(new Set([...aliases, ...(args.alternateNames ?? [])].filter(Boolean)));
  const eventKey =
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
    canonical_name: canonical.slice(0, 220),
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
    official_status: args.officialStatusOverride ?? cls.official_status,
    holiday_scope: args.holidayScopeOverride ?? holidayScope,
    event_type: args.eventTypeOverride ?? cls.event_type,
    source_volume: args.volume,
    source_section: args.section,
    raw_source_text: args.raw.slice(0, 2000),
    notes: args.notes ?? null,
    source_url: args.sourceUrl ?? null,
    instances,
  };
}

function applyKoovagamCorrection(
  record: ParsedEncyclopediaRecord,
  corrections: string[]
): ParsedEncyclopediaRecord | null {
  if (!isKoovagamFestivalName(record.canonical_name)) return record;
  record.country_code = "IN";
  record.admin1_code = "TN";
  record.state_or_province = "Tamil Nadu";
  record.district_or_county = "Kallakurichi";
  record.locality = "Koovagam";
  record.canonical_name = "Koovagam Koothandavar Festival";
  record.event_key = KOOVAGAM_EVENT_KEY;
  record.alternate_names = Array.from(
    new Set([...record.alternate_names, "Koovagam Koothandavar Thiruvizha"])
  );
  record.notes =
    "Ulundurpet area (corrected to Kallakurichi district following the 2019 bifurcation from Villupuram).";
  if (!corrections.some((c) => c.toLowerCase().includes("koovagam"))) {
    corrections.push(
      "Assigned Koovagam Koothandavar Festival to Kallakurichi district (Ulundurpet), not Villupuram."
    );
  }
  return record;
}

function parseTnE1Bullet(
  cleaned: string,
  raw: string,
  ctx: { volume: Volume; section: string; geo: GeoContext }
): ParsedEncyclopediaRecord[] {
  const m = cleaned.match(
    /^(\d{1,2})\s+([A-Za-z]{3,9})\s+2026\s*(?:\([^)]+\))?\s*[—–-]\s*(.+)$/
  );
  if (!m) return [];
  const day = Number(m[1]);
  const monthRaw = m[2]!.toLowerCase();
  const monthAbbr = MONTH_ABBR[monthRaw];
  const monthNum = MONTH_NUMBER[monthRaw.slice(0, 3)];
  if (!monthAbbr || !monthNum) return [];
  const isoDate = `2026-${String(monthNum).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  if (!isValidIsoDate(isoDate)) return [];
  const rawTitle = stripTags(m[3]!).replace(/\.$/, "").trim();
  const bankOnly =
    /annual closing of accounts/i.test(rawTitle) &&
    /not a general|banks? only|commercial and cooperative/i.test(rawTitle);
  const shortTitleRaw = rawTitle.split("(")[0]!.trim();
  const canonicalTitle = bankOnly
    ? "Annual Closing of Accounts (Banks Only)"
    : shortTitleRaw;
  const dateRuleFixed = `${String(day).padStart(2, "0")} ${monthAbbr}`;

  let computeRule = dateRuleFixed;
  if (/thai poosam/i.test(canonicalTitle)) computeRule = "Thai Poosam";
  else if (/ramzan|idul.?l fitr/i.test(canonicalTitle)) computeRule = "Ramzan / Eid al-Fitr";
  else if (/bakrid|idul azha/i.test(canonicalTitle)) computeRule = "Bakrid / Eid al-Adha";
  else if (/muharram/i.test(canonicalTitle)) computeRule = "Muharram";
  else if (/milad/i.test(canonicalTitle)) computeRule = "Milad-un-Nabi";
  else if (/good friday/i.test(canonicalTitle)) computeRule = "Good Friday";
  else if (/krishna jayanthi/i.test(canonicalTitle)) computeRule = "Krishna Jayanthi";
  else if (/vinayakar/i.test(canonicalTitle)) computeRule = "Vinayaka Chaturthi";
  else if (/deepavali/i.test(canonicalTitle)) computeRule = "Deepavali";
  else if (/telugu new year/i.test(canonicalTitle)) computeRule = "Ugadi / Telugu New Year";
  else if (/vijaya dasami/i.test(canonicalTitle)) computeRule = "Vijaya Dasami";
  else if (/ayutha pooja/i.test(canonicalTitle)) computeRule = "Ayudha Pooja";

  const calSys = inferCalendarSystem(canonicalTitle, `${computeRule} ${rawTitle}`);
  const computed = computeAnnualInstancesForRule({
    canonicalName: canonicalTitle,
    dateRule: computeRule,
    calendarSystem: calSys,
    years: [2025, 2027, 2028, 2029, 2030],
  });
  computed.push({
    calendar_year: 2026,
    local_start_date: isoDate,
    local_end_date: isoDate,
    confirmation_status: "confirmed",
    calculation_method: "tn_go_708_2026",
    sunset_start: calSys === "hijri",
    notes: "G.O. Ms. No. 708 (2026 Tamil Nadu notification)",
  });

  const record = makeRecord({
    volume: ctx.volume,
    section: "E1",
    geo: ctx.geo,
    titleRaw: canonicalTitle,
    dateRule: dateRuleFixed,
    description: rawTitle,
    raw,
    notes: bankOnly
      ? "Restricted to commercial and cooperative banks; not a general state-government public holiday (G.O. Ms. No. 708, 11 November 2025)."
      : "Tamil Nadu Notified Public Holiday (G.O. Ms. No. 708, 11 November 2025).",
    categoryOverride: {
      category_slug: "state_holiday",
      official_status: bankOnly ? "RESTRICTED_BANK_ONLY" : "PUBLIC_HOLIDAY",
      holiday_scope: bankOnly ? "restricted" : "state",
      event_type: bankOnly ? "BANK_HOLIDAY" : "PUBLIC_HOLIDAY",
    },
    instancesOverride: computed,
    eventKeyOverride: normalizeSlugKey(["in", "tn", canonicalTitle]),
    canonicalOverride: canonicalTitle,
    alternateNames: bankOnly
      ? ["Annual closing of accounts for commercial and cooperative banks only"]
      : [rawTitle],
  });
  return record ? [record] : [];
}

function parsePipeRecord(
  rawLine: string,
  ctx: { volume: Volume; section: string }
): ParsedEncyclopediaRecord | null {
  const collapsed = rawLine.replace(/\s+/g, " ").trim();
  const pipeIdx = collapsed.indexOf("|");
  if (pipeIdx <= 0) return null;
  const left = collapsed.slice(0, pipeIdx).trim();
  const right = collapsed.slice(pipeIdx + 1).trim();
  if (!left || !right || /^DATE/i.test(left) || /^-+$/.test(left)) return null;
  if (!isAcceptableTitle(right.split("—")[0] ?? right, right)) return null;

  const geo = emptyGeo(null);
  if (ctx.section === "B") {
    const dashParts = right.split("—");
    const countryName = (dashParts[0] ?? "").trim();
    const eventTitleRaw = dashParts.slice(1).join("—").trim() || right;
    const countryCode =
      resolveCountryCode(countryName) ?? resolveCountryFromText(countryName);
    const calSys = inferCalendarSystem(eventTitleRaw, `${left} ${right}`);
    const canonicalName = `${countryName} — ${eventTitleRaw.replace(/\([^)]*\)/g, "").trim()}`;
    const cls = classifyCategory("B", eventTitleRaw, right);
    const record = makeRecord({
      volume: ctx.volume,
      section: ctx.section,
      geo: geoForCountry(countryCode),
      titleRaw: canonicalName,
      dateRule: left,
      description: right,
      raw: collapsed,
      categoryOverride: cls,
      calendarSystemOverride: calSys,
      alternateNames: [eventTitleRaw],
      eventKeyOverride: normalizeSlugKey([countryCode || countryName, eventTitleRaw]),
    });
    return record;
  }

  const [titlePart, ...descParts] = right.split("—");
  const rawNames = (titlePart ?? right)
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);
  const canonicalName = rawNames[0] ?? right.slice(0, 120);
  const calSys = inferCalendarSystem(canonicalName, `${left} ${right}`);
  const cls = classifyCategory(ctx.section, canonicalName, right);
  return makeRecord({
    volume: ctx.volume,
    section: ctx.section,
    geo,
    titleRaw: canonicalName,
    dateRule: left,
    description: descParts.join("—").trim() || right,
    raw: collapsed,
    categoryOverride: cls,
    calendarSystemOverride: calSys,
    alternateNames: rawNames.slice(1),
    eventKeyOverride: normalizeSlugKey(["global", canonicalName]),
  });
}

function splitClauses(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (ch === "(" || ch === "[") depth += 1;
    else if ((ch === ")" || ch === "]") && depth > 0) depth -= 1;
    if (depth > 0) continue;
    if (ch === ";") {
      const piece = text.slice(start, i);
      if (piece.trim()) out.push(piece);
      start = i + 1;
      continue;
    }
    if (ch === "." && (i + 1 >= text.length || /\s/.test(text[i + 1] ?? ""))) {
      const nextChar = text.slice(i + 1).match(/\S/)?.[0] ?? "";
      if (nextChar && /[A-ZÀ-Þ]/.test(nextChar)) {
        const before = text.slice(start, i);
        if (/(?:^|[\s.])(?:Dr|St|Mr|Mrs|Ms|No|Mt|Ft|Jr|Sr|[A-Z])$/.test(before.trim())) continue;
        if (before.trim()) out.push(before);
        start = i + 1;
      }
    }
  }
  const tail = text.slice(start);
  if (tail.trim()) out.push(tail);
  return out
    .map((s) => s.trim().replace(/^[•\-\s]+/, "").replace(/\.$/, "").trim())
    .filter(Boolean);
}

function extractTitleFromItem(text: string): string {
  let t = stripTags(text).trim();
  const paren = t.indexOf("(");
  if (paren > 2) t = t.slice(0, paren).trim();
  return cleanTitle(t);
}

function isExternalDateMatch(text: string, match: DateRuleMatch): boolean {
  if (match.index <= 2) return false;
  // Parenthetical/bracketed annotations (match.index points at the opening bracket).
  if (text[match.index] === "(" || text[match.index] === "[") return true;
  const before = text.slice(0, match.index);
  if (/[(\[,;:–—-]\s*$/.test(before)) return true;
  if (
    /\b(?:in|on|during|around|usually|generally|typically|traditionally|often|falls?|observed|celebrated|held|occurs?|is|are|be|been|being|from|by|through|until|early|mid|late|scheduled|announced|planned|expected|the)\s+$/i.test(
      before
    )
  ) {
    return true;
  }
  if (
    /^(?:first|second|third|fourth|fifth|last|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(
      match.rule
    )
  ) {
    return true;
  }
  if (/^\d/.test(match.rule)) return true;
  return false;
}

function isSpecificDateMatch(match: DateRuleMatch | null): boolean {
  if (!match) return false;
  const r = match.rule.toLowerCase().trim();
  if (!r) return false;
  if (/\d/.test(r)) return true;
  if (
    /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/.test(r) ||
    /\b(?:computus|spring|summer|autumn|fall|winter|monsoon|easter|carnival|advent|lent|pentecost|orthodox|lunar|full moon|new moon|nyepi|galungan|pawukon|chithirai|panguni|aadi|avani|purattasi|aippasi|margazhi|vaikasi|masi|karthigai|thai|maasi|holi|diwali|deepavali|pongal|onam|navaratri|navratri|shivaratri|ramadan|ramzan|eid|muharram|milad|vesak|purim|passover|rosh|yom kippur|hanukkah|christmas|new year|good friday|holy week|ash wednesday|timkat|meskel|nowruz|navroz|songkran|losar|labour day|labor day|memorial day|thanksgiving|veterans day|columbus day|indigenous peoples|martin luther king|presidents)\b/.test(
      r
    )
  ) {
    return true;
  }
  return false;
}

export function buildRecordFromClause(
  clauseRaw: string,
  ctx: { volume: Volume; section: string; geo: GeoContext },
  monthHint: string | null,
  rawBlock?: string
): ParsedEncyclopediaRecord | null {
  const cleaned = stripTags(clauseRaw)
    .replace(/^[•\-\s]+/, "")
    .replace(/\s+/g, " ")
    .replace(/\.$/, "")
    .trim();
  if (!cleaned || isMetaClause(cleaned)) return null;
  const raw = rawBlock ?? cleaned;

  const colonMatch = cleaned.match(/^([A-Z][^:]{2,60}):\s+(.+)$/);
  if (colonMatch) {
    const title = cleanTitle(colonMatch[1]!);
    const rest = colonMatch[2]!;
    const dateMatch = extractDateRule(rest);
    const dateRule = isSpecificDateMatch(dateMatch)
      ? dateMatch!.rule
      : monthHint
        ? monthTitleCase(monthHint)
        : (dateMatch?.rule ?? "Variable / organizer-announced");
    return makeRecord({
      volume: ctx.volume,
      section: ctx.section,
      geo: ctx.geo,
      titleRaw: title,
      dateRule,
      description: cleaned,
      raw,
      monthHint,
    });
  }

  const lead = cleaned.match(/^(\d{1,2}(?:\s*[–\-/]\s*\d{1,2})?)\s+(.+)$/);
  if (lead) {
    const dayPart = lead[1]!;
    const remainder = lead[2]!.trim();
    const maxDay = Math.max(
      ...dayPart.split(/[–\-/]/).map((d) => Number(d.trim()) || 0)
    );
    if (maxDay >= 1 && maxDay <= 31) {
      const monthLead = remainder.match(/^([A-Za-z]{3,9})\b\s*(.*)$/);
      const monthWord = monthLead?.[1]?.toLowerCase();
      const monthAbbr = monthWord ? MONTH_ABBR[monthWord] : undefined;
      if (monthWord && monthAbbr) {
        const title = extractTitleFromItem(monthLead?.[2] ?? "");
        return makeRecord({
          volume: ctx.volume,
          section: ctx.section,
          geo: ctx.geo,
          titleRaw: title,
          dateRule: `${dayPart} ${monthWord}`,
          description: cleaned,
          raw,
          monthHint,
        });
      }
      if (monthHint) {
        const title = extractTitleFromItem(remainder);
        return makeRecord({
          volume: ctx.volume,
          section: ctx.section,
          geo: ctx.geo,
          titleRaw: title,
          dateRule: `${dayPart} ${monthTitleCase(monthHint).slice(0, 3)}`,
          description: cleaned,
          raw,
          monthHint,
        });
      }
    }
  }

  const clauseDate = extractDateRule(cleaned);
  if (
    clauseDate &&
    isExternalDateMatch(cleaned, clauseDate) &&
    isSpecificDateMatch(clauseDate)
  ) {
    const title = cleanTitle(cleaned.slice(0, clauseDate.index));
    if (title.length >= 3) {
      const rec = makeRecord({
        volume: ctx.volume,
        section: ctx.section,
        geo: ctx.geo,
        titleRaw: title,
        dateRule: clauseDate.rule,
        description: cleaned,
        raw,
        monthHint,
      });
      if (rec) return rec;
    }
  }

  const title = extractTitleFromItem(cleaned);
  const dateRule = monthHint
    ? monthTitleCase(monthHint)
    : isSpecificDateMatch(clauseDate)
      ? clauseDate!.rule
      : "Variable / organizer-announced";
  return makeRecord({
    volume: ctx.volume,
    section: ctx.section,
    geo: ctx.geo,
    titleRaw: title,
    dateRule,
    description: cleaned,
    raw,
    monthHint,
  });
}

function parseSemicolonBlock(
  block: string,
  ctx: { volume: Volume; section: string; geo: GeoContext },
  monthHint: string | null = null
): ParsedEncyclopediaRecord[] {
  const cleaned = block
    .replace(/^•\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return [];
  let month = monthHint;
  let body = cleaned;
  const mm = cleaned.match(MONTH_PREFIX_RE);
  if (mm) {
    month = mm[1]!;
    body = mm[2]!;
  } else {
    const headingPrefix = cleaned.match(
      /^([A-Z][A-Z /&'’().-]{3,80})\s+[—–]\s+(.+)$/
    );
    if (headingPrefix) {
      const label = headingPrefix[1]!.trim().toUpperCase();
      if (/^NOTE\b/.test(label)) return [];
      const rest = headingPrefix[2]!;
      if (/^NEW YEAR(?:'?S DAY)?$/.test(label)) {
        month = "JANUARY";
        body = /^\d{1,2}\s+Jan\b/i.test(rest)
          ? rest.replace(/^(\d{1,2}\s+Jan)\b/i, "New Year’s Day ($1)")
          : `New Year’s Day; ${rest}`;
      } else {
        body = rest;
      }
    }
  }
  const records: ParsedEncyclopediaRecord[] = [];
  for (const clause of splitClauses(body)) {
    const rec = buildRecordFromClause(clause, ctx, month, cleaned);
    if (rec) records.push(rec);
  }
  return records;
}

function parseNoDashBullet(
  cleaned: string,
  raw: string,
  ctx: { volume: Volume; section: string; geo: GeoContext }
): ParsedEncyclopediaRecord[] {
  if (!cleaned || isMetaClause(cleaned)) return [];
  const dateMatch = extractDateRule(cleaned);
  const semi = cleaned.indexOf(";");
  let titleSource = semi > 0 ? cleaned.slice(0, semi) : cleaned;
  if (
    dateMatch &&
    dateMatch.index > 2 &&
    dateMatch.index < titleSource.length &&
    isExternalDateMatch(cleaned, dateMatch)
  ) {
    const before = cleaned.slice(0, dateMatch.index).trim();
    if (before.length >= 3) titleSource = before;
  }
  const title = cleanTitle(titleSource);
  const dateRule = dateMatch?.rule ?? "Variable / organizer-announced";
  const rec = makeRecord({
    volume: ctx.volume,
    section: ctx.section,
    geo: ctx.geo,
    titleRaw: title,
    dateRule,
    description: cleaned,
    raw,
  });
  return rec ? [rec] : [];
}

function regionGeoFromLeft(left: string, base: GeoContext): GeoContext {
  const countryCode = resolveCountryCode(left);
  if (countryCode) {
    return geoForCountry(countryCode);
  }
  if (left.includes(",")) {
    const parts = left.split(",").map((p) => p.trim()).filter(Boolean);
    return {
      ...base,
      locality: parts[0] ?? null,
      stateOrProvince: parts.slice(1).join(", ") || base.stateOrProvince,
    };
  }
  if (/^(?:ACT|NSW|Victoria|Queensland|South Australia|Tasmania|Northern Territory|Western Australia|Australian Capital Territory)$/i.test(left)) {
    const map: Record<string, { code: string; name: string }> = {
      ACT: { code: "ACT", name: "Australian Capital Territory" },
      NSW: { code: "NSW", name: "New South Wales" },
      Victoria: { code: "VIC", name: "Victoria" },
      Queensland: { code: "QLD", name: "Queensland" },
      "South Australia": { code: "SA", name: "South Australia" },
      Tasmania: { code: "TAS", name: "Tasmania" },
      "Northern Territory": { code: "NT", name: "Northern Territory" },
      "Western Australia": { code: "WA", name: "Western Australia" },
      "Australian Capital Territory": { code: "ACT", name: "Australian Capital Territory" },
    };
    const hit = map[left] ?? map[left.toUpperCase()];
    if (hit) {
      return withGeo("AU", { admin1Code: hit.code, stateOrProvince: hit.name });
    }
  }
  if (/^Scotland$/i.test(left)) {
    return withGeo("GB", { admin1Code: "SCT", stateOrProvince: "Scotland" });
  }
  if (/^Wales$/i.test(left)) {
    return withGeo("GB", { admin1Code: "WLS", stateOrProvince: "Wales" });
  }
  if (/^Northern Ireland$/i.test(left)) {
    return withGeo("GB", { admin1Code: "NIR", stateOrProvince: "Northern Ireland" });
  }
  if (/^England$/i.test(left)) {
    return withGeo("GB", { admin1Code: "ENG", stateOrProvince: "England" });
  }
  return { ...base, stateOrProvince: left };
}

function parseRegionFirstBullet(
  left: string,
  right: string,
  raw: string,
  ctx: { volume: Volume; section: string; geo: GeoContext },
  dateMatch: DateRuleMatch | null
): ParsedEncyclopediaRecord[] {
  const out: ParsedEncyclopediaRecord[] = [];
  const geo = regionGeoFromLeft(left, ctx.geo);
  const multi = right.match(/^(.+?\([^)]*\))\s+and\s+(.+?\([^)]*\).*)$/);
  let subParts: string[] = [right];
  if (multi) {
    const firstParen = multi[1]!.match(/\(([^)]*)\)/);
    const secondParen = multi[2]!.match(/\(([^)]*)\)/);
    const dateish = (s: string | undefined) =>
      !!s && /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|spring|summer|autumn|fall|winter|monsoon)\b/i.test(s);
    if (dateish(firstParen?.[1]) && dateish(secondParen?.[1])) {
      subParts = [multi[1]!.trim(), multi[2]!.trim()];
    }
  }
  for (const sub of subParts) {
    const subDate = extractDateRule(sub) ?? (subParts.length === 1 ? dateMatch : null);
    const title = titleFromRight(sub, subDate, { cutAtDate: true, cutAtComma: false });
    if (!isAcceptableTitle(title, sub)) continue;
    const rec = makeRecord({
      volume: ctx.volume,
      section: ctx.section,
      geo,
      titleRaw: title,
      dateRule: subDate?.rule ?? "Variable / organizer-announced",
      description: sub,
      raw,
    });
    if (rec) out.push(rec);
  }
  return out;
}

function looksLikeDescriptionStart(right: string): boolean {
  return /^(?:observed\s+by|a\s+|an\s+|the\s+|this\s+|these\s+|dates?\b|annual\b|traditional\b|official\b|religious\b|islamic\b|christian\b|hindu\b|muslim\b|jewish\b|buddhist\b|sikh\b|shia\b|sunni\b|most\b|many\b|some\b|each\b|every\b|held\b|usually\b|generally\b|typically\b|normally\b|often\b|varies\b|varying\b|periodic\b|multi-?year\b|biennial\b|triennial\b|quadrennial\b|every\s+(?:two|three|four|five|six|\d))/i.test(
    right
  );
}

function looksLikeRuleLabel(left: string): boolean {
  return /^(?:every\b|annual(?:ly)?\b|biennial\b|triennial\b|quadrennial\b|periodic\b|variable\b|irregular\b|multi-?year\b|once\b|when\b|usually\b|generally\b|typically\b|dates?\b|held\b|varies\b|cycle\b|edition\b|multi-year\b)/i.test(
    left
  ) || /\byears?\)?$/i.test(left) || /\bcycle\b/i.test(left);
}

function startsWithDateish(text: string): boolean {
  const m = extractDateRule(text);
  if (!m || m.index > 1) return false;
  if (/^\d/.test(m.rule)) return true;
  if (
    /^(?:first|second|third|fourth|fifth|last|early|mid|late|spring|summer|autumn|fall|winter|monsoon|usually|generally|typically|around|in|on|during|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december|every|annual|biennial|triennial|periodic|variable|date)\b/i.test(
      m.rule
    )
  ) {
    return true;
  }
  return false;
}

function splitPairedClauses(clause: string): string[] {
  const m = clause.match(/^(.+?\([^)]*\d[^)]*\))\s+and\s+(.+)$/);
  if (m) return [m[1]!.trim(), m[2]!.trim()];
  return [clause];
}

function parseV1FBullet(
  cleaned: string,
  raw: string,
  ctx: { volume: Volume; section: string; geo: GeoContext }
): ParsedEncyclopediaRecord[] {
  const colon = cleaned.match(/^([A-Z][A-Za-z .'’-]{2,40}):\s+(.+)$/);
  if (colon) {
    const place = colon[1]!.trim();
    const rest = colon[2]!;
    let geo = resolveV1FPlace(place, ctx.geo);
    if (!geo.countryCode) {
      const country = resolveCountryFromText(place) ?? ctx.geo.countryCode;
      geo = { ...geo, countryCode: country };
    }
    const out: ParsedEncyclopediaRecord[] = [];
    for (const clause of splitClauses(rest)) {
      const rec = buildRecordFromClause(clause, { ...ctx, geo }, null, raw);
      if (rec) out.push(rec);
    }
    return out;
  }
  const dash = cleaned.match(/^(.{2,160}?)\s+[—–]\s+(.+)$/);
  if (!dash) return parseNoDashBullet(cleaned, raw, ctx);
  const left = dash[1]!.trim();
  const right = dash[2]!.trim();

  if (
    startsWithDateish(right) ||
    /^(?:dates?\b|major\b|organizer\b|city\/region\b|varies\b|held\b|usually\b|generally\b|typically\b|annual\b|when\b|where\b)/i.test(
      right
    )
  ) {
    const dateMatch = extractDateRule(right);
    const rec = makeRecord({
      volume: ctx.volume,
      section: ctx.section,
      geo: ctx.geo,
      titleRaw: left,
      dateRule: dateMatch?.rule ?? "Variable / organizer-announced",
      description: right,
      raw,
    });
    return rec ? [rec] : [];
  }

  // Place-first bullet: "Region / country — Event (date); Event (date)."
  const geo = resolveV1FPlace(left, ctx.geo);
  const out: ParsedEncyclopediaRecord[] = [];
  for (const clause of splitClauses(right)) {
    for (const sub of splitPairedClauses(clause)) {
      const rec = buildRecordFromClause(sub, { ...ctx, geo }, null, raw);
      if (rec) out.push(rec);
    }
  }
  return out;
}

function parseBullet(
  textBlock: string,
  ctx: { volume: Volume; section: string; geo: GeoContext }
): ParsedEncyclopediaRecord[] {
  const raw = textBlock.trim();
  const cleaned = stripTags(raw.replace(/^•\s*/, "")).replace(/\s+/g, " ").trim();
  if (!cleaned) return [];

  if (ctx.section === "E1") {
    return parseTnE1Bullet(cleaned, raw, ctx);
  }

  if (ctx.volume === "V1" && ctx.section === "A") {
    const dash = cleaned.match(/^(.{2,160}?)\s+[—–]\s+(.+)$/);
    if (dash) {
      const left = dash[1]!.trim();
      const right = dash[2]!.trim();
      const dateMatch = extractDateRule(right);
      const rec = makeRecord({
        volume: ctx.volume,
        section: ctx.section,
        geo: ctx.geo,
        titleRaw: left,
        dateRule: dateMatch?.rule ?? firstClause(right),
        description: right,
        raw,
      });
      return rec ? [rec] : [];
    }
    return parseNoDashBullet(cleaned, raw, ctx);
  }

  if (ctx.volume === "V1" && ctx.section === "E2") {
    const mm = cleaned.match(MONTH_PREFIX_RE);
    if (mm) {
      return parseSemicolonBlock(cleaned, ctx, mm[1]!);
    }
  }

  if (ctx.volume === "V1" && ctx.section === "D2") {
    const dash = cleaned.match(/^(.{2,160}?)\s+[—–]\s+(.+)$/);
    if (dash) {
      const left = dash[1]!.trim();
      const right = dash[2]!.trim();
      const dateMatch = extractDateRule(right);
      const rec = makeRecord({
        volume: ctx.volume,
        section: ctx.section,
        geo: ctx.geo,
        titleRaw: left,
        dateRule: dateMatch?.rule ?? firstClause(right),
        description: right,
        raw,
      });
      return rec ? [rec] : [];
    }
    return parseNoDashBullet(cleaned, raw, ctx);
  }

  if (ctx.volume === "V1" && ctx.section === "F") {
    return parseV1FBullet(cleaned, raw, ctx);
  }

  const dash = cleaned.match(/^(.{2,160}?)\s+[—–]\s+(.+)$/);
  if (!dash) {
    return parseNoDashBullet(cleaned, raw, ctx);
  }
  const left = dash[1]!.trim();
  const right = dash[2]!.trim();
  if (isDateLikeRule(left)) {
    if (looksLikeDescriptionStart(right)) {
      // "Ramadan, Eid al-Fitr and Eid al-Adha — Observed by ...": the left side is the
      // event title and the right side is descriptive text.
      const rightDate = extractDateRule(right);
      const leftDate = extractDateRule(left);
      const title = cleanTitle(left);
      const rec = makeRecord({
        volume: ctx.volume,
        section: ctx.section,
        geo: ctx.geo,
        titleRaw: title,
        dateRule: leftDate?.rule ?? rightDate?.rule ?? "Variable / organizer-announced",
        description: right,
        raw,
      });
      return rec ? [rec] : [];
    }
    const title = titleFromRight(right, null, { cutAtDate: false });
    const rec = makeRecord({
      volume: ctx.volume,
      section: ctx.section,
      geo: ctx.geo,
      titleRaw: title,
      dateRule: left,
      description: right,
      raw,
    });
    return rec ? [rec] : [];
  }
  const rightDate = extractDateRule(right);
  if (rightDate) {
    if (looksLikeDescriptionStart(right)) {
      const title = cleanTitle(left);
      const rec = makeRecord({
        volume: ctx.volume,
        section: ctx.section,
        geo: ctx.geo,
        titleRaw: title,
        dateRule: rightDate.rule,
        description: right,
        raw,
      });
      return rec ? [rec] : [];
    }
    return parseRegionFirstBullet(left, right, raw, ctx, rightDate);
  }
  const title = titleFromRight(right, null, { cutAtDate: false });
  if (looksLikeRuleLabel(left)) {
    const rec = makeRecord({
      volume: ctx.volume,
      section: ctx.section,
      geo: ctx.geo,
      titleRaw: title,
      dateRule: left,
      description: right,
      raw,
    });
    return rec ? [rec] : [];
  }
  // Event-first bullet whose right side is a description/cycle ("Ise Jingu Shikinen
  // Sengu — periodic rebuilding ceremony ...").
  if (looksLikeDescriptionStart(right)) {
    const eventTitle = cleanTitle(left);
    const cycle = right.match(/\b(\d+)[- ]year\s+cycle\b/i);
    const rec = makeRecord({
      volume: ctx.volume,
      section: ctx.section,
      geo: ctx.geo,
      titleRaw: eventTitle,
      dateRule: cycle ? `Every ${cycle[1]} years` : "Periodic / organizer-announced",
      description: right,
      raw,
    });
    return rec ? [rec] : [];
  }
  // Place-first bullet without an explicit date ("• Bordeaux — Fête le Vin ...").
  const geo = regionGeoFromLeft(left, ctx.geo);
  const rec = makeRecord({
    volume: ctx.volume,
    section: ctx.section,
    geo,
    titleRaw: title,
    dateRule: "Variable / organizer-announced",
    description: right,
    raw,
  });
  return rec ? [rec] : [];
}

function parseJBlock(
  heading: string,
  blockLines: string[],
  section: string
): ParsedEncyclopediaRecord | null {
  const labels: Record<string, string> = {};
  let current = "";
  for (const rawLine of blockLines) {
    const t = rawLine.trim();
    if (!t) continue;
    const m = t.match(
      /^(Scope|Location|Locations|Date rule|Type|Calendar treatment|Date status|Source)\s*:\s*(.*)$/i
    );
    if (m) {
      current = m[1]!.toLowerCase();
      labels[current] = (m[2] ?? "").trim();
    } else if (current) {
      labels[current] = `${labels[current] ?? ""} ${t}`.trim();
    }
  }
  const dateRuleRaw = stripTags(labels["date rule"] ?? "")
    .replace(/\s+/g, " ")
    .replace(/\.$/, "")
    .trim();
  const dateRule = dateRuleRaw || "Variable / organizer-announced";
  const location = (labels["location"] ?? labels["locations"] ?? "").trim();
  const scope = (labels["scope"] ?? "").trim();
  const treatment = (labels["calendar treatment"] ?? "").trim();
  const type = (labels["type"] ?? "").trim();

  let country: string | null = null;
  let state: string | null = null;
  let locality: string | null = null;
  if (location) {
    const countries = resolveCountryFromTextAll(location);
    if (countries.length === 1) {
      country = countries[0]!;
      if (labels["location"]) {
        const segments = location
          .replace(/\.$/, "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (segments.length >= 3) {
          locality = segments[0] ?? null;
          state = segments.slice(1, -1).join(", ");
        } else if (segments.length === 2) {
          locality = segments[0] ?? null;
        } else if (
          segments.length === 1 &&
          !/global|host|various|weather|participating/i.test(segments[0]!)
        ) {
          locality = segments[0]!;
        }
      }
    }
  }

  const title = cleanTitle(heading);
  const description = [
    scope || location,
    `Date rule: ${dateRule}`,
    type,
    treatment,
  ]
    .filter(Boolean)
    .join(". ");
  const cls = classifyCategory(section, title, description);
  const calSys = inferCalendarSystem(title, `${dateRule} ${description}`);
  let instances = computeAnnualInstancesForRule({
    canonicalName: title,
    dateRule,
    calendarSystem: calSys,
  });
  if (
    /every\s+(?:two|three|four)\s+years|biennial|triennial|quadrennial|three-year|two-year|four-year|periodic/i.test(
      dateRule
    ) &&
    !/\b(?:19|20)\d{2}\b/.test(dateRule)
  ) {
    instances = [];
  }
  return makeRecord({
    volume: "V3",
    section,
    geo: withGeo(country, { stateOrProvince: state, locality }),
    titleRaw: title,
    dateRule,
    description,
    raw: `${heading}\n${blockLines.join("\n")}`,
    categoryOverride: cls,
    calendarSystemOverride: calSys,
    instancesOverride: instances,
    eventKeyOverride: normalizeSlugKey(["v3", country || "global", title]),
  });
}

function parseSingleVolume(
  volume: Volume,
  content: string,
  corrections: string[]
): ParsedEncyclopediaRecord[] {
  const lines = content.split(/\r?\n/);
  const records: ParsedEncyclopediaRecord[] = [];

  let currentSection = "";
  let currentGeo: GeoContext = emptyGeo(null);

  let bulletBuffer = "";
  let bulletGeo: GeoContext = emptyGeo(null);
  let paragraphBuffer = "";
  let paragraphGeo: GeoContext = emptyGeo(null);
  let paragraphLastLine = "";
  let pipeBuffer = "";
  let jBlockHeading: string | null = null;
  let jBlockLines: string[] = [];

  const pushRecord = (rec: ParsedEncyclopediaRecord | null) => {
    if (!rec) return;
    const checked = applyKoovagamCorrection(rec, corrections);
    if (!checked) return;
    if (currentSection === "E1") {
      const idx = records.findIndex((r) => r.event_key === checked.event_key);
      if (idx >= 0) {
        // Authoritative G.O. notification record supersedes earlier V1 records.
        mergeRecord(checked, records[idx]!);
        records[idx] = checked;
        return;
      }
    }
    records.push(checked);
  };

  const flushBullet = () => {
    if (bulletBuffer.trim()) {
      const parsed = parseBullet(bulletBuffer, {
        volume,
        section: currentSection,
        geo: bulletGeo,
      });
      for (const r of parsed) pushRecord(r);
    }
    bulletBuffer = "";
  };

  const flushParagraph = () => {
    if (paragraphBuffer.trim()) {
      const parsed = parseSemicolonBlock(paragraphBuffer, {
        volume,
        section: currentSection,
        geo: paragraphGeo,
      });
      for (const r of parsed) pushRecord(r);
    }
    paragraphBuffer = "";
    paragraphLastLine = "";
    paragraphGeo = emptyGeo(null);
  };

  const flushPipe = () => {
    if (pipeBuffer.trim()) {
      pushRecord(parsePipeRecord(pipeBuffer, { volume, section: currentSection }));
    }
    pipeBuffer = "";
  };

  const flushJBlock = () => {
    if (jBlockHeading) {
      pushRecord(parseJBlock(jBlockHeading, jBlockLines, currentSection));
    }
    jBlockHeading = null;
    jBlockLines = [];
  };

  const flushAll = () => {
    flushBullet();
    flushParagraph();
    flushPipe();
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (!trimmed) {
      flushBullet();
      flushParagraph();
      flushPipe();
      continue;
    }

    // Section / subsection headers
    const secMatch = trimmed.match(/^SECTION\s+([A-Z]\d?)\b/i);
    const subMatch = trimmed.match(/^([A-Z]\d?(?:-[A-Z])?)\.\s+/);
    if (secMatch || subMatch) {
      flushAll();
      flushJBlock();
      currentSection = (secMatch?.[1] ?? subMatch?.[1] ?? currentSection).toUpperCase();
      currentGeo = sectionResetGeo(volume, currentSection);
      continue;
    }

    if (isSeparatorLine(trimmed)) {
      continue;
    }

    if (!currentSection) {
      continue;
    }

    if (isSkippedSection(volume, currentSection)) {
      continue;
    }

    if (isHeadingLine(lines, i, volume, currentSection)) {
      flushAll();
      if (volume === "V3" && currentSection.startsWith("J")) {
        flushJBlock();
        jBlockHeading = trimmed;
        jBlockLines = [];
        continue;
      }
      const res = resolveHeading(volume, currentSection, trimmed, currentGeo);
      if (res?.kind === "context") {
        currentGeo = res.geo;
      } else if (res?.kind === "meta") {
        if (res.geo) {
          currentGeo = { ...currentGeo, ...res.geo };
        }
      } else {
        // Unknown heading: do not keep stale geography attribution.
        if (volume === "V2" && /^[BC]/.test(currentSection)) {
          currentGeo = emptyGeo(null);
        }
      }
      continue;
    }

    // V3 Section J block content
    if (volume === "V3" && currentSection.startsWith("J")) {
      if (jBlockHeading) jBlockLines.push(line);
      continue;
    }

    // Bullet start
    if (trimmed.startsWith("•")) {
      flushBullet();
      flushParagraph();
      flushPipe();
      bulletBuffer = trimmed;
      bulletGeo = { ...currentGeo };
      continue;
    }

    // Pipe records (V1 A/B, V2 A2)
    if (trimmed.includes("|") && (currentSection.startsWith("A") || currentSection === "B")) {
      flushPipe();
      flushBullet();
      flushParagraph();
      pipeBuffer = trimmed;
      continue;
    }
    if (pipeBuffer && /^\s{2,}/.test(line) && !/^(Scope|Location|Locations|Date rule|Type|Calendar treatment)\s*:/i.test(trimmed)) {
      pipeBuffer += ` ${trimmed}`;
      continue;
    }

    // V1 C/D3/E3 semicolon paragraphs
    if (
      volume === "V1" &&
      (currentSection === "C" || currentSection === "D3" || currentSection === "E3")
    ) {
      const hasContext =
        currentSection === "C"
          ? !!currentGeo.countryCode
          : currentSection === "D3"
            ? !!currentGeo.admin1Code
            : !!currentGeo.district;
      if (hasContext) {
        const startsMonth = MONTH_PREFIX_RE.test(trimmed);
        const startsNote = /^NOTE\b/i.test(trimmed);
        const startsCapsPrefix =
          !startsMonth &&
          /^[A-Z][A-Z /&'’().-]{3,80}\s+[—–]\s+/.test(trimmed);
        if (
          paragraphBuffer &&
          (startsMonth ||
            startsCapsPrefix ||
            startsNote ||
            /[.)]$/.test(paragraphLastLine))
        ) {
          flushParagraph();
        }
        if (startsNote) continue;
        if (!paragraphBuffer) {
          paragraphGeo = { ...currentGeo };
        }
        paragraphBuffer = paragraphBuffer ? `${paragraphBuffer} ${trimmed}` : trimmed;
        paragraphLastLine = trimmed;
      }
      continue;
    }

    // Continuation lines for active bullet (indented) or multi-line meta lines
    if (bulletBuffer && /^\s{2,}/.test(line)) {
      if (!/^(Scope|Location|Locations|Date rule|Type|Calendar treatment)\s*:/i.test(trimmed)) {
        bulletBuffer += ` ${trimmed}`;
      }
      continue;
    }

    // Unindented continuation lines for bullets (some seeds wrap at column 0)
    if (bulletBuffer && !/^(?:NOTE|Definition|Purpose|Source|Sources)\b/i.test(trimmed)) {
      const lastCh = bulletBuffer.trim().slice(-1);
      if (!/[.!?\]\)]$/.test(lastCh) || /^\[[A-Z]/.test(trimmed)) {
        bulletBuffer += ` ${trimmed}`;
      }
    }
  }

  flushAll();
  flushJBlock();
  return records;
}

function mergeRecord(
  existing: ParsedEncyclopediaRecord,
  incoming: ParsedEncyclopediaRecord
): void {
  if (incoming.description.length > existing.description.length) {
    existing.description = incoming.description;
  }
  if (incoming.notes && !existing.notes) existing.notes = incoming.notes;
  if (incoming.source_url && !existing.source_url) existing.source_url = incoming.source_url;
  if (!existing.country_code && incoming.country_code) existing.country_code = incoming.country_code;
  if (!existing.admin1_code && incoming.admin1_code) existing.admin1_code = incoming.admin1_code;
  if (!existing.state_or_province && incoming.state_or_province) {
    existing.state_or_province = incoming.state_or_province;
  }
  if (!existing.district_or_county && incoming.district_or_county) {
    existing.district_or_county = incoming.district_or_county;
  }
  if (!existing.locality && incoming.locality) existing.locality = incoming.locality;
  existing.alternate_names = Array.from(
    new Set([...existing.alternate_names, ...incoming.alternate_names])
  );
  if (
    existing.source_section !== "E1" &&
    incoming.date_rule.length > existing.date_rule.length &&
    !/variable|organizer/i.test(incoming.date_rule)
  ) {
    existing.date_rule = incoming.date_rule;
  }

  for (const inst of incoming.instances) {
    const exact = existing.instances.find(
      (e) =>
        e.calendar_year === inst.calendar_year &&
        e.local_start_date === inst.local_start_date
    );
    if (exact) {
      if (
        inst.calculation_method === "tn_go_708_2026" &&
        exact.calculation_method !== "tn_go_708_2026"
      ) {
        Object.assign(exact, inst);
      }
      continue;
    }
    const existingSameYear = existing.instances.filter(
      (e) => e.calendar_year === inst.calendar_year
    );
    const existingConfirmed = existingSameYear.some(
      (e) => e.confirmation_status === "confirmed"
    );
    if (existingConfirmed && inst.confirmation_status !== "confirmed") continue;
    if (inst.confirmation_status === "confirmed" && !existingConfirmed) {
      existing.instances = existing.instances.filter(
        (e) => e.calendar_year !== inst.calendar_year
      );
      existing.instances.push(inst);
    } else if (existingSameYear.length > 0) {
      continue;
    } else {
      existing.instances.push(inst);
    }
  }
}

export function parseAllEncyclopedias(): EncyclopediaParseSummary {
  const dir = path.join(process.cwd(), "supabase", "seed", "encyclopedia");
  const mergedMap = new Map<string, ParsedEncyclopediaRecord>();
  const correctionsApplied: string[] = [];
  let duplicatesSkipped = 0;
  const countsByVolume: Record<EncyclopediaVolume, number> = {
    V1: 0,
    V2: 0,
    V3: 0,
    V4: 0,
  };

  for (const item of ENCYCLOPEDIA_FILES) {
    const filePath = path.join(dir, item.filename);
    if (!fs.existsSync(filePath)) {
      throw new Error(
        `Encyclopedia seed file missing: ${item.filename} (expected at ${filePath}).`
      );
    }
    const rawText = fs.readFileSync(filePath, "utf8");
    const parsed =
      item.volume === "V4"
        ? parseVolume4Content(rawText)
        : parseSingleVolume(item.volume, rawText, correctionsApplied);
    countsByVolume[item.volume] = parsed.length;

    for (const rec of parsed) {
      const key = rec.event_key || normalizeSlugKey([rec.country_code || "global", rec.canonical_name]);
      rec.event_key = key;
      const existing = mergedMap.get(key);
      if (!existing) {
        mergedMap.set(key, rec);
      } else if (rec.source_volume !== existing.source_volume) {
        mergeRecord(existing, rec);
      } else {
        duplicatesSkipped += 1;
      }
    }
  }

  return {
    records: Array.from(mergedMap.values()),
    duplicatesSkipped,
    correctionsApplied,
    countsByVolume,
  };
}

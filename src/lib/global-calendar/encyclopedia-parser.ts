import fs from "node:fs";
import path from "node:path";
import {
  computeAnnualInstancesForRule,
  inferCalendarSystem,
  type ComputedAnnualInstance,
} from "@/lib/global-calendar/date-systems";
import {
  resolveCountryCode,
  TAMIL_NADU_DISTRICTS,
} from "@/lib/global-calendar/geography-seed";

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

const ENCYCLOPEDIA_FILES: Array<{
  volume: "V1" | "V2" | "V3";
  filename: string;
}> = [
  { volume: "V1", filename: "World_Calendar_Events_Encyclopedia_V1.txt" },
  {
    volume: "V2",
    filename: "World_Calendar_Events_Encyclopedia_V2_NEW_CONTENT_ONLY.txt",
  },
  {
    volume: "V3",
    filename: "World_Calendar_Events_Encyclopedia_V3_NEW_CONTENT_ONLY.txt",
  },
];

const TN_DISTRICT_NAMES = new Set(
  TAMIL_NADU_DISTRICTS.map((d) => d.name.toUpperCase())
);

function normalizeSlugKey(parts: Array<string | null | undefined>): string {
  return parts
    .filter(Boolean)
    .join("-")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}

function classifyCategory(
  section: string,
  name: string,
  desc: string
): { category_slug: string; official_status: string; holiday_scope: string; event_type: string } {
  const s = section.toUpperCase();
  const text = `${name} ${desc}`.toLowerCase();

  if (s.startsWith("A")) {
    const isUn = /\(un\)|\(unesco\)|\(who|\(fao|\[un\]|\[unesco\]|\[agency\]/i.test(desc);
    return {
      category_slug: isUn ? "international_observance" : "awareness_day",
      official_status: isUn ? "INTERNATIONAL_OBSERVANCE" : "AWARENESS_CAMPAIGN",
      holiday_scope: "none",
      event_type: isUn ? "OBSERVANCE" : "AWARENESS",
    };
  }
  if (s.startsWith("B") || s === "E1") {
    return {
      category_slug: s === "E1" ? "state_holiday" : "national_holiday",
      official_status: "PUBLIC_HOLIDAY",
      holiday_scope: s === "E1" ? "state" : "national",
      event_type: "PUBLIC_HOLIDAY",
    };
  }
  if (s.startsWith("J1")) {
    return {
      category_slug: "sports_event",
      official_status: "RECURRING_ORGANIZER_SERIES",
      holiday_scope: "none",
      event_type: "SPORT_EVENT",
    };
  }
  if (s.startsWith("J2") || s.startsWith("J3")) {
    return {
      category_slug: "arts_trade",
      official_status: "RECURRING_ORGANIZER_SERIES",
      holiday_scope: "none",
      event_type: "CULTURAL_FESTIVAL",
    };
  }
  if (s.startsWith("J4") || /solstice|equinox|bloom|aurora|season/i.test(text)) {
    return {
      category_slug: "seasonal_astronomy",
      official_status: "SEASONAL_WINDOW",
      holiday_scope: "none",
      event_type: "SEASONAL",
    };
  }
  if (/temple|church|mosque|eid|ramadan|easter|christmas|diwali|pongal|thaipusam|shiva|amman|murugan|pooja|puja|perahera|navaratri|hebrew|hanukkah|vesak|gurpurab/.test(text)) {
    return {
      category_slug: "religious_festival",
      official_status: "TRADITIONAL_COMMUNITY_EVENT",
      holiday_scope: "none",
      event_type: "RELIGIOUS_OBSERVANCE",
    };
  }
  if (s.includes("E3") || s.includes("E2") || s.startsWith("K") || s.startsWith("L") || s.startsWith("M") || s.startsWith("N") || s.startsWith("O")) {
    return {
      category_slug: "district_festival",
      official_status: "TRADITIONAL_COMMUNITY_EVENT",
      holiday_scope: "none",
      event_type: "REGIONAL_EVENT",
    };
  }
  return {
    category_slug: "cultural_festival",
    official_status: "CULTURAL_FESTIVAL",
    holiday_scope: "none",
    event_type: "CULTURAL_FESTIVAL",
  };
}

function applyMandatoryV2Corrections(
  record: ParsedEncyclopediaRecord,
  corrections: string[]
): ParsedEncyclopediaRecord | null {
  const lowerName = `${record.canonical_name} ${record.raw_source_text}`.toLowerCase();

  // Mandatory Koovagam Koothandavar correction from V2 & Section 14.4
  if (lowerName.includes("koovagam")) {
    if (
      record.district_or_county?.toLowerCase() === "villupuram" ||
      record.district_or_county?.toLowerCase() === "viluppuram"
    ) {
      corrections.push(
        "Removed obsolete Villupuram grouping for Koovagam Koothandavar Festival (moved to Kallakurichi / Ulundurpet)."
      );
      return null;
    }
    record.country_code = "IN";
    record.admin1_code = "TN";
    record.state_or_province = "Tamil Nadu";
    record.district_or_county = "Kallakurichi";
    record.locality = "Koovagam";
    record.notes =
      "Ulundurpet area (corrected to Kallakurichi district following 2019 bifurcation from Villupuram).";
    record.event_key = "in-tn-kkl-koovagam-koothandavar-festival";
  }

  return record;
}

function parseSectionPipeRecord(
  line: string,
  ctx: { volume: "V1" | "V2" | "V3"; section: string }
): ParsedEncyclopediaRecord | null {
  const pipeIdx = line.indexOf("|");
  if (pipeIdx <= 0) return null;

  const left = line.slice(0, pipeIdx).trim();
  const right = line.slice(pipeIdx + 1).trim();
  if (!left || !right || left.startsWith("DATE") || left.startsWith("---")) return null;

  // Section B National Days: "Jan 01 | Cuba — Triumph of the Revolution / Liberation Day"
  if (ctx.section === "B") {
    const dashParts = right.split("—");
    const countryName = (dashParts[0] ?? "").trim();
    const eventTitleRaw = dashParts.slice(1).join("—").trim() || right;
    const countryCode = resolveCountryCode(countryName);
    const calSys = inferCalendarSystem(eventTitleRaw, left);
    const cls = classifyCategory("B", eventTitleRaw, right);
    const canonicalName = `${countryName} — ${eventTitleRaw.replace(/\([^)]*\)/g, "").trim()}`;
    return {
      event_key: normalizeSlugKey([countryCode || countryName, eventTitleRaw]),
      canonical_name: canonicalName.slice(0, 220),
      local_name: null,
      alternate_names: [eventTitleRaw],
      description: right,
      country_code: countryCode,
      admin1_code: null,
      state_or_province: null,
      district_or_county: null,
      locality: null,
      time_zone: "UTC",
      calendar_system: calSys,
      date_rule: left,
      category_slug: cls.category_slug,
      official_status: cls.official_status,
      holiday_scope: cls.holiday_scope,
      event_type: cls.event_type,
      source_volume: ctx.volume,
      source_section: ctx.section,
      raw_source_text: line,
      notes: null,
      source_url: null,
      instances: computeAnnualInstancesForRule({
        canonicalName,
        dateRule: left,
        calendarSystem: calSys,
      }),
    };
  }

  // Section A / A2 International Observances: "Jan 04 | World Braille Day — Raises awareness..."
  const [titlePart, ...descParts] = right.split("—");
  const rawNames = (titlePart ?? right).split("/").map((s) => s.trim()).filter(Boolean);
  const canonicalName = rawNames[0] ?? right.slice(0, 120);
  const calSys = inferCalendarSystem(canonicalName, left + " " + right);
  const cls = classifyCategory(ctx.section, canonicalName, right);

  return {
    event_key: normalizeSlugKey(["global", canonicalName]),
    canonical_name: canonicalName.slice(0, 220),
    local_name: null,
    alternate_names: rawNames.slice(1),
    description: descParts.join("—").trim() || right,
    country_code: null,
    admin1_code: null,
    state_or_province: null,
    district_or_county: null,
    locality: null,
    time_zone: "UTC",
    calendar_system: calSys,
    date_rule: left,
    category_slug: cls.category_slug,
    official_status: cls.official_status,
    holiday_scope: cls.holiday_scope,
    event_type: cls.event_type,
    source_volume: ctx.volume,
    source_section: ctx.section,
    raw_source_text: line,
    notes: null,
    source_url: null,
    instances: computeAnnualInstancesForRule({
      canonicalName,
      dateRule: left,
      calendarSystem: calSys,
    }),
  };
}

function parseBulletOrSemicolonItems(
  textBlock: string,
  ctx: {
    volume: "V1" | "V2" | "V3";
    section: string;
    countryCode: string | null;
    stateOrProvince: string | null;
    admin1Code: string | null;
    district: string | null;
  }
): ParsedEncyclopediaRecord[] {
  const out: ParsedEncyclopediaRecord[] = [];
  const cleaned = textBlock.replace(/^[•\-*]\s*/, "").trim();
  if (!cleaned || /^NOTE[:\s]|^DATE\s+|^SOURCE/i.test(cleaned)) return out;

  // Case 1: Tamil Nadu 2026 notified list: "• 15 Jan 2026 (Thu) — Pongal."
  const tn2026 = cleaned.match(
    /^(\d{1,2}\s+[A-Za-z]{3,9}\s+2026)\s*(?:\([^)]+\))?\s*[—\-]\s*(.+)$/
  );
  if (tn2026 && ctx.section === "E1") {
    const dateStr = tn2026[1]!;
    const rawTitle = tn2026[2]!.replace(/\.$/, "").trim();
    const shortTitle = rawTitle.split("(")[0]!.trim();
    const calSys = inferCalendarSystem(shortTitle, dateStr + " " + rawTitle);
    const parsedDt = new Date(`${dateStr} 12:00:00 UTC`);
    const isoDate = !Number.isNaN(parsedDt.getTime())
      ? parsedDt.toISOString().slice(0, 10)
      : "2026-01-01";
    const computed = computeAnnualInstancesForRule({
      canonicalName: shortTitle,
      dateRule: dateStr,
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

    out.push({
      event_key: normalizeSlugKey(["in", "tn", shortTitle]),
      canonical_name: shortTitle.slice(0, 220),
      local_name: null,
      alternate_names: [],
      description: rawTitle,
      country_code: "IN",
      admin1_code: "TN",
      state_or_province: "Tamil Nadu",
      district_or_county: null,
      locality: null,
      time_zone: "Asia/Kolkata",
      calendar_system: calSys,
      date_rule: dateStr.replace(/\s+2026/, ""),
      category_slug: "state_holiday",
      official_status: "PUBLIC_HOLIDAY",
      holiday_scope: "state",
      event_type: "PUBLIC_HOLIDAY",
      source_volume: ctx.volume,
      source_section: "E1",
      raw_source_text: textBlock,
      notes: "Tamil Nadu Notified Public Holiday (2026 G.O. 708)",
      source_url: null,
      instances: computed,
    });
    return out;
  }

  // Case 2: Bullet with date/season — "• 14 March — Dita e Verës / Summer Day, rooted in..."
  const bulletDash = cleaned.match(/^([^—\n]{2,65})\s+—\s+(.+)$/);
  if (bulletDash && (textBlock.trim().startsWith("•") || /^[A-Z]+\s+—/.test(cleaned))) {
    const dateRule = bulletDash[1]!.trim();
    const rest = bulletDash[2]!.trim();
    const pieces = rest.split(/,\s+|;\s+/);
    const title = pieces[0]!.replace(/\.$/, "").trim();
    if (title.length < 3 || title.length > 140) return out;
    const calSys = inferCalendarSystem(title, dateRule + " " + rest);
    const cls = classifyCategory(ctx.section, title, rest);
    out.push({
      event_key: normalizeSlugKey([
        ctx.countryCode || "global",
        ctx.admin1Code,
        ctx.district,
        title,
      ]),
      canonical_name: title,
      local_name: null,
      alternate_names: [],
      description: rest,
      country_code: ctx.countryCode,
      admin1_code: ctx.admin1Code,
      state_or_province: ctx.stateOrProvince,
      district_or_county: ctx.district,
      locality: null,
      time_zone: ctx.countryCode === "IN" ? "Asia/Kolkata" : "UTC",
      calendar_system: calSys,
      date_rule: dateRule,
      category_slug: cls.category_slug,
      official_status: cls.official_status,
      holiday_scope: cls.holiday_scope,
      event_type: cls.event_type,
      source_volume: ctx.volume,
      source_section: ctx.section,
      raw_source_text: textBlock,
      notes: null,
      source_url: null,
      instances: computeAnnualInstancesForRule({
        canonicalName: title,
        dateRule,
        calendarSystem: calSys,
      }),
    });
    return out;
  }

  // Case 3: Semicolon-separated list (Country calendars / State / District paragraphs)
  const segments = cleaned
    .replace(/^[A-Z]+(?:\s+AND\s+[A-Z]+)?\s+[—:]\s+/, "")
    .split(/;\s+/)
    .map((s) => s.trim().replace(/\.$/, ""))
    .filter((s) => s.length >= 4 && s.length <= 220);

  for (const seg of segments) {
    if (/^(the above|note|exact|consult|local governments|dates|check )/i.test(seg)) {
      continue;
    }
    const parensMatch = seg.match(/^([^(]+)\(([^)]+)\)(.*)$/);
    const title = (parensMatch?.[1] ?? seg).trim();
    const parenDate = (parensMatch?.[2] ?? "Seasonal / Variable").trim();
    if (title.length < 3 || title.length > 140) continue;

    // Lead digits like "15 Independence Day" or "01 Jan New Year"
    const leadDate = title.match(/^(\d{1,2}(?:\/\d{1,2}|[–\-]\d{1,2})?(?:\s+[A-Za-z]{3,9})?)\s+(.+)$/);
    const finalTitle = leadDate ? leadDate[2]!.trim() : title;
    const finalRule = leadDate ? leadDate[1]!.trim() : parenDate;
    const calSys = inferCalendarSystem(finalTitle, finalRule + " " + seg);
    const cls = classifyCategory(ctx.section, finalTitle, seg);

    out.push({
      event_key: normalizeSlugKey([
        ctx.countryCode || "global",
        ctx.admin1Code,
        ctx.district,
        finalTitle,
      ]),
      canonical_name: finalTitle.slice(0, 220),
      local_name: null,
      alternate_names: [],
      description: seg,
      country_code: ctx.countryCode,
      admin1_code: ctx.admin1Code,
      state_or_province: ctx.stateOrProvince,
      district_or_county: ctx.district,
      locality: null,
      time_zone: ctx.countryCode === "IN" ? "Asia/Kolkata" : "UTC",
      calendar_system: calSys,
      date_rule: finalRule,
      category_slug: cls.category_slug,
      official_status: cls.official_status,
      holiday_scope: cls.holiday_scope,
      event_type: cls.event_type,
      source_volume: ctx.volume,
      source_section: ctx.section,
      raw_source_text: seg,
      notes: null,
      source_url: null,
      instances: computeAnnualInstancesForRule({
        canonicalName: finalTitle,
        dateRule: finalRule,
        calendarSystem: calSys,
      }),
    });
  }

  return out;
}

function parseSingleVolume(
  volume: "V1" | "V2" | "V3",
  content: string,
  corrections: string[]
): ParsedEncyclopediaRecord[] {
  const lines = content.split(/\r?\n/);
  const records: ParsedEncyclopediaRecord[] = [];

  let currentSection = "";
  let currentCountryCode: string | null = null;
  let currentState: string | null = null;
  let currentAdmin1: string | null = null;
  let currentDistrict: string | null = null;

  // Multi-line bullet buffer
  let bulletBuffer = "";
  const flushBullet = () => {
    if (!bulletBuffer.trim()) return;
    const parsed = parseBulletOrSemicolonItems(bulletBuffer, {
      volume,
      section: currentSection,
      countryCode: currentCountryCode,
      stateOrProvince: currentState,
      admin1Code: currentAdmin1,
      district: currentDistrict,
    });
    for (const r of parsed) {
      const checked = applyMandatoryV2Corrections(r, corrections);
      if (checked) records.push(checked);
    }
    bulletBuffer = "";
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    const trimmed = line.trim();

    if (!trimmed) {
      flushBullet();
      continue;
    }

    // Major SECTION headers
    const secMatch = trimmed.match(/^(?:SECTION\s+([A-Z0-9]+)|([E-S]\d)\.)\s+[—\-]/);
    if (secMatch) {
      flushBullet();
      currentSection = secMatch[1] || secMatch[2] || currentSection;
      if (currentSection.startsWith("D")) {
        currentCountryCode = "IN";
        currentState = null;
        currentAdmin1 = null;
        currentDistrict = null;
      } else if (currentSection.startsWith("E")) {
        currentCountryCode = "IN";
        currentState = "Tamil Nadu";
        currentAdmin1 = "TN";
        currentDistrict = null;
      } else if (currentSection.startsWith("J")) {
        currentCountryCode = null;
        currentState = null;
        currentAdmin1 = null;
        currentDistrict = null;
      }
      continue;
    }

    // Subheading check (followed or preceded by --- or ===)
    const isUpperHeading =
      /^[A-Z0-9\s,'’&/\-().:]{3,90}$/.test(trimmed) &&
      !/^[-=]+$/.test(trimmed) &&
      !trimmed.includes("|") &&
      !trimmed.startsWith("•");

    if (isUpperHeading) {
      const nextLine = (lines[i + 1] ?? "").trim();
      const prevLine = (lines[i - 1] ?? "").trim();
      const hasUnderline = /^[-=]{5,}$/.test(nextLine) || /^[-=]{5,}$/.test(prevLine);

      if (hasUnderline) {
        flushBullet();
        const headingClean = trimmed
          .replace(/—\s*ADDITIONAL LOCAL LEADS$/i, "")
          .replace(/\s*\(UT\)|\(NCT\)/gi, "")
          .trim();

        const asCountry = resolveCountryCode(headingClean);
        if (asCountry) {
          currentCountryCode = asCountry;
          currentState = null;
          currentAdmin1 = null;
          currentDistrict = null;
        } else if (TN_DISTRICT_NAMES.has(headingClean.toUpperCase())) {
          currentCountryCode = "IN";
          currentState = "Tamil Nadu";
          currentAdmin1 = "TN";
          currentDistrict =
            headingClean.charAt(0).toUpperCase() + headingClean.slice(1).toLowerCase();
        } else if (currentSection.startsWith("D")) {
          currentCountryCode = "IN";
          currentState = headingClean;
          currentAdmin1 = headingClean.slice(0, 2).toUpperCase();
          currentDistrict = null;
        } else if (currentSection.startsWith("K")) {
          currentCountryCode = headingClean.includes("CANADA")
            ? "CA"
            : headingClean.includes("MEXICO")
              ? "MX"
              : "US";
        }
        continue;
      }
    }

    // Pipe format (Sections A, A2, B)
    if (trimmed.includes("|") && (currentSection.startsWith("A") || currentSection === "B")) {
      flushBullet();
      const r = parseSectionPipeRecord(trimmed, { volume, section: currentSection });
      if (r) {
        const checked = applyMandatoryV2Corrections(r, corrections);
        if (checked) records.push(checked);
      }
      continue;
    }

    // V3 Section J / S named blocks (e.g. SUMMER OLYMPIC GAMES, S1/S2 headers)
    if (
      volume === "V3" &&
      currentSection.startsWith("J") &&
      /^[A-Z0-9\s,'’&/\-–()]{4,80}$/.test(trimmed) &&
      !/^[-=]+$/.test(trimmed) &&
      i + 1 < lines.length &&
      lines[i + 1]!.trim().startsWith("Scope:")
    ) {
      flushBullet();
      const scopeLine = (lines[i + 1] ?? "").replace(/^Scope:\s*/i, "").trim();
      const ruleLine = (lines[i + 2] ?? "").replace(/^Date rule:\s*/i, "").trim();
      const cls = classifyCategory(currentSection, trimmed, scopeLine + " " + ruleLine);
      records.push({
        event_key: normalizeSlugKey(["v3", trimmed]),
        canonical_name: trimmed,
        local_name: null,
        alternate_names: [],
        description: `${scopeLine}. ${ruleLine}`,
        country_code: null,
        admin1_code: null,
        state_or_province: null,
        district_or_county: null,
        locality: null,
        time_zone: "UTC",
        calendar_system: "gregorian",
        date_rule: ruleLine || "Organizer / Periodic Cycle",
        category_slug: cls.category_slug,
        official_status: cls.official_status,
        holiday_scope: "none",
        event_type: cls.event_type,
        source_volume: "V3",
        source_section: currentSection,
        raw_source_text: `${trimmed}\n${scopeLine}\n${ruleLine}`,
        notes: null,
        source_url: null,
        instances: [],
      });
      continue;
    }

    // Bullet / country / district paragraph lines
    if (
      trimmed.startsWith("•") ||
      currentSection.startsWith("C") ||
      currentSection.startsWith("D") ||
      currentSection.startsWith("E") ||
      currentSection.startsWith("K") ||
      currentSection.startsWith("L") ||
      currentSection.startsWith("M") ||
      currentSection.startsWith("N") ||
      currentSection.startsWith("O") ||
      currentSection.startsWith("S")
    ) {
      if (trimmed.startsWith("•") || /^[A-Z]+\s+[—:]/.test(trimmed)) {
        flushBullet();
        bulletBuffer = trimmed;
      } else if (bulletBuffer) {
        bulletBuffer += ` ${trimmed}`;
      } else {
        bulletBuffer = trimmed;
      }
    }
  }

  flushBullet();
  return records;
}

export function parseAllEncyclopedias(): EncyclopediaParseSummary {
  const dir = path.join(process.cwd(), "supabase", "seed", "encyclopedia");
  const mergedMap = new Map<string, ParsedEncyclopediaRecord>();
  const correctionsApplied: string[] = [];
  let duplicatesSkipped = 0;
  const countsByVolume: Record<"V1" | "V2" | "V3", number> = { V1: 0, V2: 0, V3: 0 };

  for (const item of ENCYCLOPEDIA_FILES) {
    const filePath = path.join(dir, item.filename);
    if (!fs.existsSync(filePath)) continue;
    const rawText = fs.readFileSync(filePath, "utf8");
    const parsed = parseSingleVolume(item.volume, rawText, correctionsApplied);
    countsByVolume[item.volume] = parsed.length;

    for (const rec of parsed) {
      // Exact canonical dedup identity combines key, country, region, district, rule
      const dedupId = normalizeSlugKey([
        rec.country_code || "global",
        rec.admin1_code,
        rec.district_or_county,
        rec.canonical_name,
      ]);
      rec.event_key = dedupId || rec.event_key;

      const existing = mergedMap.get(rec.event_key);
      if (!existing) {
        mergedMap.set(rec.event_key, rec);
      } else if (rec.source_volume !== existing.source_volume) {
        // Additive merge: V2/V3 updates extend/correct V1 without losing V1 description
        existing.description =
          rec.description.length > existing.description.length
            ? rec.description
            : existing.description;
        if (rec.notes) existing.notes = rec.notes;
        if (rec.district_or_county && !existing.district_or_county) {
          existing.district_or_county = rec.district_or_county;
        }
        const existingYears = new Set(existing.instances.map((i) => `${i.calendar_year}:${i.local_start_date}`));
        for (const inst of rec.instances) {
          const k = `${inst.calendar_year}:${inst.local_start_date}`;
          if (!existingYears.has(k)) {
            existing.instances.push(inst);
            existingYears.add(k);
          }
        }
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

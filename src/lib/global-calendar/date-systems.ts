export interface ComputedAnnualInstance {
  calendar_year: number;
  local_start_date: string;
  local_end_date: string;
  confirmation_status:
    | "confirmed"
    | "provisional"
    | "traditional-window"
    | "organizer-pending";
  calculation_method: string;
  sunset_start: boolean;
  notes?: string;
}

const MONTHS: Record<string, number> = {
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

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
};

function daysInMonth(year: number, month: number): number {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return 0;
  }
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function isValidDateParts(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || year < 1 || year > 9999) return false;
  if (!Number.isInteger(month) || month < 1 || month > 12) return false;
  if (!Number.isInteger(day) || day < 1) return false;
  return day <= daysInMonth(year, month);
}

function ymd(year: number, month: number, day: number): string {
  if (!isValidDateParts(year, month, day)) {
    throw new RangeError(`Invalid calendar date: ${year}-${month}-${day}`);
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** UTC-safe calendar-day arithmetic (never depends on the host timezone). */
function addDaysYmd(baseYmd: string, deltaDays: number): string {
  const [y, m, d] = baseYmd.split("-").map(Number);
  if (!isValidDateParts(y!, m!, d!)) {
    throw new RangeError(`Invalid base date: ${baseYmd}`);
  }
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/** Anonymous Gregorian Easter Computus (Western Christian). */
export function computeWesternEaster(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return ymd(year, month, day);
}

/** Orthodox Easter in Gregorian calendar (Julian Easter + century offset). */
export function computeOrthodoxEaster(year: number): string {
  const a = year % 4;
  const b = year % 7;
  const c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31);
  const day = ((d + e + 114) % 31) + 1;
  const julianDate = ymd(year, month, day);
  const gregorianShift = Math.floor(year / 100) - Math.floor(year / 400) - 2;
  return addDaysYmd(julianDate, gregorianShift);
}

/** Find nth (1..4 or -1 for last) weekday (0..6) in a given Gregorian month (1..12). */
export function findNthWeekdayInMonth(
  year: number,
  month: number,
  weekday: number,
  ordinal: 1 | 2 | 3 | 4 | -1
): string {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Invalid year/month for weekday rule: ${year}-${month}`);
  }
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
    throw new RangeError(`Invalid weekday: ${weekday}`);
  }
  if (ordinal === -1) {
    const lastDay = new Date(Date.UTC(year, month, 0));
    const diff = (lastDay.getUTCDay() - weekday + 7) % 7;
    return ymd(year, month, lastDay.getUTCDate() - diff);
  }
  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const offset = (weekday - firstDay.getUTCDay() + 7) % 7;
  return ymd(year, month, 1 + offset + (ordinal - 1) * 7);
}

type IcuCalType = "islamic-umalqura" | "hebrew" | "chinese" | "ethiopic";

const ICU_FORMATTERS: Record<
  IcuCalType,
  { num: Intl.DateTimeFormat; long: Intl.DateTimeFormat }
> = {
  "islamic-umalqura": {
    num: new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
      timeZone: "UTC",
      year: "numeric",
      month: "numeric",
      day: "numeric",
    }),
    long: new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
      timeZone: "UTC",
      month: "long",
    }),
  },
  hebrew: {
    num: new Intl.DateTimeFormat("en-u-ca-hebrew", {
      timeZone: "UTC",
      year: "numeric",
      month: "numeric",
      day: "numeric",
    }),
    long: new Intl.DateTimeFormat("en-u-ca-hebrew", {
      timeZone: "UTC",
      month: "long",
    }),
  },
  chinese: {
    num: new Intl.DateTimeFormat("en-u-ca-chinese", {
      timeZone: "UTC",
      year: "numeric",
      month: "numeric",
      day: "numeric",
    }),
    long: new Intl.DateTimeFormat("en-u-ca-chinese", {
      timeZone: "UTC",
      month: "long",
    }),
  },
  ethiopic: {
    num: new Intl.DateTimeFormat("en-u-ca-ethiopic", {
      timeZone: "UTC",
      year: "numeric",
      month: "numeric",
      day: "numeric",
    }),
    long: new Intl.DateTimeFormat("en-u-ca-ethiopic", {
      timeZone: "UTC",
      month: "long",
    }),
  },
};

type YearlyCalendarRow = {
  isoDate: string;
  year: number;
  monthName: string;
  monthNum: number;
  day: number;
};

const YEAR_CALENDAR_CACHE = new Map<string, YearlyCalendarRow[]>();

function getYearlyCalendarRows(
  gregYear: number,
  calendar: IcuCalType
): YearlyCalendarRow[] {
  const key = `${calendar}:${gregYear}`;
  const cached = YEAR_CALENDAR_CACHE.get(key);
  if (cached) return cached;

  const { num, long } = ICU_FORMATTERS[calendar];
  const rows: YearlyCalendarRow[] = [];
  const start = Date.UTC(gregYear, 0, 1, 12, 0, 0);
  for (let i = 0; i < 366; i += 1) {
    const dt = new Date(start + i * 86_400_000);
    if (dt.getUTCFullYear() !== gregYear) break;
    try {
      const parts = num.formatToParts(dt);
      const monthPart =
        long.formatToParts(dt).find((p) => p.type === "month")?.value ?? "";
      rows.push({
        isoDate: dt.toISOString().slice(0, 10),
        year: Number(parts.find((p) => p.type === "year")?.value ?? 0),
        monthName: monthPart.toLowerCase(),
        monthNum: Number(parts.find((p) => p.type === "month")?.value ?? 0),
        day: Number(parts.find((p) => p.type === "day")?.value ?? 0),
      });
    } catch {
      // Ignore single-day edge cases
    }
  }
  YEAR_CALENDAR_CACHE.set(key, rows);
  return rows;
}

function scanGregorianYearForCalendarTarget(
  gregYear: number,
  calendar: IcuCalType,
  matchFn: (parts: { year: number; monthName: string; monthNum: number; day: number }) => boolean
): string[] {
  const rows = getYearlyCalendarRows(gregYear, calendar);
  const hits: string[] = [];
  for (const r of rows) {
    if (matchFn(r)) hits.push(r.isoDate);
  }
  return hits;
}

// Verified Hindu & Tamil Lunisolar multi-year table (2025-2030, IST India reference)
const HINDU_TAMIL_TABLE: Record<string, Record<number, { start: string; end?: string; status?: "confirmed" | "provisional" }>> = {
  thai_pongal: {
    2025: { start: "2025-01-14", status: "confirmed" },
    2026: { start: "2026-01-15", status: "confirmed" },
    2027: { start: "2027-01-15", status: "provisional" },
    2028: { start: "2028-01-15", status: "provisional" },
    2029: { start: "2029-01-14", status: "provisional" },
    2030: { start: "2030-01-15", status: "provisional" },
  },
  tamil_puthandu: {
    2025: { start: "2025-04-14", status: "confirmed" },
    2026: { start: "2026-04-14", status: "confirmed" },
    2027: { start: "2027-04-14", status: "provisional" },
    2028: { start: "2028-04-14", status: "provisional" },
    2029: { start: "2029-04-14", status: "provisional" },
    2030: { start: "2030-04-14", status: "provisional" },
  },
  thaipusam: {
    2025: { start: "2025-02-11", status: "confirmed" },
    2026: { start: "2026-02-01", status: "confirmed" },
    2027: { start: "2027-01-22", status: "provisional" },
    2028: { start: "2028-02-10", status: "provisional" },
    2029: { start: "2029-01-29", status: "provisional" },
    2030: { start: "2030-02-17", status: "provisional" },
  },
  maha_shivaratri: {
    2025: { start: "2025-02-26", status: "confirmed" },
    2026: { start: "2026-02-15", status: "confirmed" },
    2027: { start: "2027-03-06", status: "provisional" },
    2028: { start: "2028-02-23", status: "provisional" },
    2029: { start: "2029-02-12", status: "provisional" },
    2030: { start: "2030-03-02", status: "provisional" },
  },
  holi: {
    2025: { start: "2025-03-14", status: "confirmed" },
    2026: { start: "2026-03-04", status: "confirmed" },
    2027: { start: "2027-03-22", status: "provisional" },
    2028: { start: "2028-03-11", status: "provisional" },
    2029: { start: "2029-02-28", status: "provisional" },
    2030: { start: "2030-03-20", status: "provisional" },
  },
  ugadi: {
    2025: { start: "2025-03-30", status: "confirmed" },
    2026: { start: "2026-03-19", status: "confirmed" },
    2027: { start: "2027-04-07", status: "provisional" },
    2028: { start: "2028-03-27", status: "provisional" },
    2029: { start: "2029-04-14", status: "provisional" },
    2030: { start: "2030-04-04", status: "provisional" },
  },
  vinayaka_chaturthi: {
    2025: { start: "2025-08-27", status: "confirmed" },
    2026: { start: "2026-09-14", status: "confirmed" },
    2027: { start: "2027-09-04", status: "provisional" },
    2028: { start: "2028-08-23", status: "provisional" },
    2029: { start: "2029-09-11", status: "provisional" },
    2030: { start: "2030-09-01", status: "provisional" },
  },
  vijayadashami: {
    2025: { start: "2025-10-02", status: "confirmed" },
    2026: { start: "2026-10-20", status: "confirmed" },
    2027: { start: "2027-10-10", status: "provisional" },
    2028: { start: "2028-09-28", status: "provisional" },
    2029: { start: "2029-10-17", status: "provisional" },
    2030: { start: "2030-10-06", status: "provisional" },
  },
  deepavali: {
    2025: { start: "2025-10-20", status: "confirmed" },
    2026: { start: "2026-11-08", status: "confirmed" },
    2027: { start: "2027-10-28", status: "provisional" },
    2028: { start: "2028-10-17", status: "provisional" },
    2029: { start: "2029-11-05", status: "provisional" },
    2030: { start: "2030-10-25", status: "provisional" },
  },
  karthigai_deepam: {
    2025: { start: "2025-12-03", status: "confirmed" },
    2026: { start: "2026-11-24", status: "confirmed" },
    2027: { start: "2027-12-12", status: "provisional" },
    2028: { start: "2028-11-30", status: "provisional" },
    2029: { start: "2029-11-19", status: "provisional" },
    2030: { start: "2030-12-09", status: "provisional" },
  },
  krishna_jayanthi: {
    2025: { start: "2025-08-16", status: "confirmed" },
    2026: { start: "2026-09-04", status: "confirmed" },
    2027: { start: "2027-08-25", status: "provisional" },
    2028: { start: "2028-08-13", status: "provisional" },
    2029: { start: "2029-09-01", status: "provisional" },
    2030: { start: "2030-08-21", status: "provisional" },
  },
};

// Balinese Saka / Pawukon observances (Nyepi is the Saka new year; Galungan recurs
// every 210 days, so some Gregorian years contain two occurrences).
const NYEPI_DATES: Record<number, string> = {
  2025: "2025-03-29",
  2026: "2026-03-19",
  2027: "2027-03-08",
  2028: "2028-03-26",
  2029: "2029-03-16",
  2030: "2030-03-05",
};

const GALUNGAN_DATES: Record<number, string[]> = {
  2025: ["2025-04-23", "2025-11-19"],
  2026: ["2026-06-17"],
  2027: ["2027-01-13", "2027-08-11"],
  2028: ["2028-03-08", "2028-10-04"],
  2029: ["2029-05-02", "2029-11-28"],
  2030: ["2030-06-26"],
};

// Approximate Gregorian windows for the Tamil solar months.
const TAMIL_MONTH_WINDOWS: Record<string, { sm: number; sd: number; em: number; ed: number }> = {
  chithirai: { sm: 4, sd: 14, em: 5, ed: 14 },
  vaikasi: { sm: 5, sd: 15, em: 6, ed: 14 },
  aani: { sm: 6, sd: 15, em: 7, ed: 14 },
  aadi: { sm: 7, sd: 15, em: 8, ed: 14 },
  avani: { sm: 8, sd: 15, em: 9, ed: 14 },
  purattasi: { sm: 9, sd: 15, em: 10, ed: 14 },
  aippasi: { sm: 10, sd: 15, em: 11, ed: 14 },
  karthigai: { sm: 11, sd: 15, em: 12, ed: 14 },
  margazhi: { sm: 12, sd: 15, em: 1, ed: 14 },
  thai: { sm: 1, sd: 15, em: 2, ed: 14 },
  maasi: { sm: 2, sd: 15, em: 3, ed: 14 },
  masi: { sm: 2, sd: 15, em: 3, ed: 14 },
  panguni: { sm: 3, sd: 15, em: 4, ed: 14 },
};

export function inferCalendarSystem(name: string, rule: string): string {
  const n = name.toLowerCase();
  const r = rule.toLowerCase();
  const combined = `${n} ${r}`;
  if (/hijri|ramadan|ramzan|eid al-fitr|eid al-adha|aidilfitri|aidiladha|hari raya (?:puasa|haji|aidil)|islamic new year|ashura|arbaeen|mawlid|milad|laylat|arafah|muharram|safar|bakrid|islamic[- ]calendar|islamic lunar calendar|islamic\s+month|\beids?\b|\brabi\s+al-|\brabi\s+(?:i|ii)\b|prophet[^.]{0,20}birthday|muhammad[^.]{0,20}birthday/.test(combined)) {
    return "hijri";
  }
  if (/hebrew|passover|rosh hashanah|yom kippur|hanukkah|purim|shavuot|sukkot|simchat torah|yom haatzmaut/.test(combined)) {
    return "hebrew";
  }
  if (/tamil|pongal|thiruvalluvar|uzhavar|puthandu|thaipusam|thai poosam|aadi|panguni|chithirai|karthigai|margazhi|koovagam|\b(?:thai|maasi|masi|aippasi|avani|purattasi|vaikasi|aani)\b/.test(combined)) {
    return "tamil";
  }
  if (/\b(?:diwali|deepavali|holi|navaratri|navratri|durga puja|dussehra|vijayadashami|vijaya dasami|ayudha|ayutha|vinayaka|ganesh|janmashtami|krishna jayanthi|shivaratri|ugadi|gudi padwa|onam|baisakhi|raksha bandhan|chhath|guru purnima|rath yatra|ram navami|hanuman jayanti|mahavir jayanti|basant panchami|karva chauth|valmiki jayanti)\b/.test(combined) || /lunar calendar \(hindu/.test(combined)) {
    return "hindu_lunisolar";
  }
  // Only infer the Chinese lunisolar calendar for genuinely Chinese calendar festivals.
  // Local events such as "Seoul Lantern Festival" or "Yamaga Lantern Festival" are Gregorian.
  if (
    /chinese new year|lunar new year|spring festival|dragon boat|mid-autumn|qingming|double ninth|chuseok|hung kings|lim festival|sanyuesan|zhuang song|sisters['’]? meal|\bmiao\b/.test(n) ||
    /^(?:chinese\s+)?lantern festival\b/.test(n) ||
    /chinese lunisolar|lunar calendar \(chinese/.test(combined) ||
    /\b(?:\d{1,2}(?:st|nd|rd|th)?|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth)\s+day\s+of\s+(?:the\s+)?(?:\d{1,2}(?:st|nd|rd|th)?|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)\s+(?:lunar|chinese)\s+month\b/.test(combined)
  ) {
    return "chinese_lunisolar";
  }
  if (/easter|good friday|ash wednesday|palm sunday|holy week|pentecost|ascension|whit monday|whit tuesday|whit sunday|shrove|mardi gras|corpus christi|orthodox|clean monday|carnival period|carnival tuesday|after carnival|before lent|pre-lenten|pre-lent/.test(combined)) {
    return "christian";
  }
  if (/vesak|wesak|waisak|visakha|buddha purnima|buddha jayanti|buddha['’]s birthday|makha bucha|magha puja|losar|asalha|magha puja|songkran|kumbal perahera|esala|buddhist lunar|buddhist lent|loy krathong|yi peng/.test(combined)) {
    return "buddhist";
  }
  if (/gurpurab|guru nanak|bandi chhor/.test(combined)) {
    return "sikh";
  }
  if (/\blunar\b|panchang|tithi|jain/.test(combined)) {
    return "hindu_lunisolar";
  }
  if (/naw-rúz|ridván|badí/.test(combined)) {
    return "badi";
  }
  if (/nowruz|yalda|zoroastrian|navroz/.test(combined)) {
    return "zoroastrian";
  }
  if (/enkutatash|meskel|timkat|irreecha|ethiopian/.test(combined)) {
    return "ethiopian";
  }
  if (/nyepi|galungan|kuningan|pawukon/.test(combined)) {
    return "balinese";
  }
  return "gregorian";
}

const MONTH_TOKEN_SOURCE =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

function normalizeRuleForDateMatch(rawRule: string): string {
  let r = rawRule
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\(month\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const qualifier =
    /^(?:usually|generally|typically|traditionally|often|around|about|approx\.?|approximately|annually|annual|held|observed|celebrated|is|in|on|during|the|each|every year|late|early|mid)[\s,:-]+/;
  const weekdayQualifier =
    /^(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)(?!\s+(?:strictly\s+)?(?:preceding|before|following|after|on\s+or\s+(?:before|after))\b)[\s,:-]+/;
  for (let i = 0; i < 4; i += 1) {
    const next = r.replace(qualifier, "").replace(weekdayQualifier, "");
    if (next === r) break;
    r = next;
  }
  return r.trim();
}

function extractMonthWindow(rule: string): { startMonth: number; endMonth: number } | null {
  const tokens: Array<{ start: number; end: number; month: number }> = [];
  const re = new RegExp(`\\b(${MONTH_TOKEN_SOURCE})\\b\\.?`, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(rule))) {
    const raw = m[0];
    const token = m[1]!.toLowerCase();
    if (token === "may" && raw[0] === "m") {
      // Lowercase "may" is normally the modal verb; accept it only in a date context.
      const before = rule.slice(Math.max(0, m.index - 28), m.index);
      const after = rule.slice(m.index + raw.length, m.index + raw.length + 28);
      const adjacentRange =
        /(?:[-/]|to|or|through|until)\s*(?:(?:late|early|mid)[-\s]?)?$/i.test(before) ||
        /^\s*(?:[-/]|to|or|through|until)\b/i.test(after);
      const dateContext =
        /(?:in|during|around|of|late|early|mid|by|from|to|annual|usually|generally|normally|traditionally|spring|summer|autumn|winter)\s*$/i.test(
          before
        ) || /^\s*(?:\d|$|[,;.)])/.test(after);
      if (!adjacentRange && !dateContext) continue;
    }
    const month = MONTHS[token];
    if (month) tokens.push({ start: m.index, end: m.index + raw.length, month });
  }
  if (tokens.length === 0) return null;
  for (let i = 0; i < tokens.length - 1; i += 1) {
    const a = tokens[i]!;
    const b = tokens[i + 1]!;
    const between = rule.slice(a.end, b.start);
    if (
      /^\s*(?:[-/]|to|or|through|until)\s*(?:(?:late|early|mid)[-\s]?)?\s*$/i.test(
        between
      )
    ) {
      return { startMonth: a.month, endMonth: b.month };
    }
  }
  return { startMonth: tokens[0]!.month, endMonth: tokens[0]!.month };
}

function extractSeasonWindow(rule: string): { startMonth: number; endMonth: number } | null {
  const m = rule.toLowerCase().match(/\b(spring|summer|autumn|fall|winter)\b/);
  if (!m) return null;
  switch (m[1]) {
    case "spring":
      return { startMonth: 3, endMonth: 5 };
    case "summer":
      return { startMonth: 6, endMonth: 8 };
    case "autumn":
    case "fall":
      return { startMonth: 9, endMonth: 11 };
    case "winter":
      return { startMonth: 12, endMonth: 2 };
    default:
      return null;
  }
}

export function computeAnnualInstancesForRule(params: {
  canonicalName: string;
  dateRule: string;
  calendarSystem: string;
  years?: number[];
}): ComputedAnnualInstance[] {
  const years = params.years ?? [2025, 2026, 2027, 2028, 2029, 2030];
  const nameL = params.canonicalName.toLowerCase();
  const rawRule = params.dateRule.trim();
  const ruleL = normalizeRuleForDateMatch(rawRule);
  const results: ComputedAnnualInstance[] = [];

  for (const year of years) {
    // 1. Fixed Gregorian dates / ranges: "Jan 01", "Dec 25", "Feb 01–07", "01–10 Dec", "14 Mar"
    const crossMonth = ruleL.match(
      /^(\d{1,2})\s+([a-z]{3,9})(?:\s+\d{4})?\s*-\s*(\d{1,2})\s+([a-z]{3,9})\b/
    );
    if (crossMonth && MONTHS[crossMonth[2]!] && MONTHS[crossMonth[4]!]) {
      const sm = MONTHS[crossMonth[2]!]!;
      const sd = Number(crossMonth[1]);
      const em = MONTHS[crossMonth[4]!]!;
      const ed = Number(crossMonth[3]);
      const endYear = em < sm ? year + 1 : year;
      if (
        isValidDateParts(year, sm, sd) &&
        isValidDateParts(endYear, em, ed) &&
        `${year}-${String(sm).padStart(2, "0")}-${String(sd).padStart(2, "0")}` <=
          `${endYear}-${String(em).padStart(2, "0")}-${String(ed).padStart(2, "0")}`
      ) {
        results.push({
          calendar_year: year,
          local_start_date: ymd(year, sm, sd),
          local_end_date: ymd(endYear, em, ed),
          confirmation_status: "confirmed",
          calculation_method: "gregorian_fixed",
          sunset_start: false,
        });
      }
      continue;
    }

    const twoDates = ruleL.match(
      /^(\d{1,2})\s+([a-z]{3,9})\s+and\s+(\d{1,2})\s+([a-z]{3,9})\b/
    );
    if (twoDates && MONTHS[twoDates[2]!] && MONTHS[twoDates[4]!]) {
      const pairs: Array<[number, number]> = [
        [MONTHS[twoDates[2]!]!, Number(twoDates[1])],
        [MONTHS[twoDates[4]!]!, Number(twoDates[3])],
      ];
      for (const [month, day] of pairs) {
        if (!isValidDateParts(year, month, day)) continue;
        results.push({
          calendar_year: year,
          local_start_date: ymd(year, month, day),
          local_end_date: ymd(year, month, day),
          confirmation_status: "confirmed",
          calculation_method: "gregorian_fixed",
          sunset_start: false,
        });
      }
      continue;
    }

    const m1 = ruleL.match(
      /^([a-z]{3,9})\s+(\d{1,2})(?:\s*[–\-/]\s*(?:([a-z]{3,9})\s+)?(\d{1,2}))?\b/
    );
    if (m1 && MONTHS[m1[1]!]) {
      const mStart = MONTHS[m1[1]!]!;
      const dStart = Number(m1[2]);
      const mEnd = m1[3] && MONTHS[m1[3]!] ? MONTHS[m1[3]!]! : mStart;
      const dEnd = m1[4] ? Number(m1[4]) : dStart;
      const endYear = mEnd < mStart ? year + 1 : year;
      if (isValidDateParts(year, mStart, dStart) && isValidDateParts(endYear, mEnd, dEnd)) {
        results.push({
          calendar_year: year,
          local_start_date: ymd(year, mStart, dStart),
          local_end_date: ymd(endYear, mEnd, dEnd),
          confirmation_status: "confirmed",
          calculation_method: "gregorian_fixed",
          sunset_start: false,
        });
      }
      continue;
    }

    const m2 = ruleL.match(/^(\d{1,2})(?:\s*[–\-/]\s*(\d{1,2}))?\s+([a-z]{3,9})\b/);
    if (m2 && MONTHS[m2[3]!]) {
      const m = MONTHS[m2[3]!]!;
      const dStart = Number(m2[1]);
      const dEnd = m2[2] ? Number(m2[2]) : dStart;
      if (isValidDateParts(year, m, dStart) && isValidDateParts(year, m, dEnd) && dEnd >= dStart) {
        results.push({
          calendar_year: year,
          local_start_date: ymd(year, m, dStart),
          local_end_date: ymd(year, m, dEnd),
          confirmation_status: "confirmed",
          calculation_method: "gregorian_fixed",
          sunset_start: false,
        });
      }
      continue;
    }

    // 2. Relative weekday rules: "Monday preceding 25 May", "Monday on or before 24 May"
    const relWdMatch = ruleL.match(
      /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)\s+(?:strictly\s+)?(preceding|before|following|after|on or before|on or after)\s+(\d{1,2})\s+([a-z]{3,9})\b/
    );
    if (
      relWdMatch &&
      WEEKDAYS[relWdMatch[1]!] !== undefined &&
      MONTHS[relWdMatch[4]!] &&
      isValidDateParts(year, MONTHS[relWdMatch[4]!]!, Number(relWdMatch[3]))
    ) {
      const wd = WEEKDAYS[relWdMatch[1]!]!;
      const month = MONTHS[relWdMatch[4]!]!;
      const day = Number(relWdMatch[3]);
      const base = new Date(Date.UTC(year, month - 1, day));
      const diff = (base.getUTCDay() - wd + 7) % 7;
      const relation = relWdMatch[2]!;
      const inclusive = /on or/.test(relation);
      const forward = /following|after/.test(relation);
      let delta: number;
      if (!forward) {
        delta = diff === 0 ? (inclusive ? 0 : -7) : -diff;
      } else {
        delta = diff === 0 ? (inclusive ? 0 : 7) : 7 - diff;
      }
      const dt = addDaysYmd(ymd(year, month, day), delta);
      results.push({
        calendar_year: year,
        local_start_date: dt,
        local_end_date: dt,
        confirmation_status: "confirmed",
        calculation_method: "gregorian_weekday_rule",
        sunset_start: false,
      });
      continue;
    }

    // 2a. Weekday rules: "First Monday in Sep", "Last Saturday in Mar", "Fourth Thursday in Nov"
    const wdMatch = ruleL.match(
      /\b(first|second|third|fourth|last)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)\s+(?:in|of)\s+([a-z]{3,9})\b/
    );
    if (wdMatch && WEEKDAYS[wdMatch[2]!] !== undefined && MONTHS[wdMatch[3]!]) {
      const ordMap: Record<string, 1 | 2 | 3 | 4 | -1> = {
        first: 1,
        second: 2,
        third: 3,
        fourth: 4,
        last: -1,
      };
      const dt = findNthWeekdayInMonth(
        year,
        MONTHS[wdMatch[3]!]!,
        WEEKDAYS[wdMatch[2]!]!,
        ordMap[wdMatch[1]!]!
      );
      results.push({
        calendar_year: year,
        local_start_date: dt,
        local_end_date: dt,
        confirmation_status: "confirmed",
        calculation_method: "gregorian_weekday_rule",
        sunset_start: false,
      });
      continue;
    }

    // 2b. "Last day of February" / "last day in Feb"
    const lastDayMatch = ruleL.match(/^last day (?:of|in) ([a-z]{3,9})\b/);
    if (lastDayMatch && MONTHS[lastDayMatch[1]!]) {
      const m = MONTHS[lastDayMatch[1]!]!;
      const dt = ymd(year, m, daysInMonth(year, m));
      results.push({
        calendar_year: year,
        local_start_date: dt,
        local_end_date: dt,
        confirmation_status: "confirmed",
        calculation_method: "gregorian_last_day_rule",
        sunset_start: false,
      });
      continue;
    }

    // 2c. Named fixed-date observances without an explicit day number in the rule.
    if (/\bchristmas\b/.test(ruleL) || /\bchristmas\b/.test(nameL)) {
      const d = ymd(year, 12, 25);
      results.push({
        calendar_year: year,
        local_start_date: d,
        local_end_date: d,
        confirmation_status: "confirmed",
        calculation_method: "gregorian_fixed",
        sunset_start: false,
      });
      continue;
    }

    // 3. Movable calendar systems (tried before generic month windows so
    //    e.g. "Maha Shivaratri (Feb/Mar)" resolves to the exact panchang date).
    let handled = false;

    // 3a. Christian movable computus
    if (params.calendarSystem === "christian") {
      const isOrthodox = /orthodox|kataklysmos/.test(nameL + " " + ruleL);
      const easter = isOrthodox
        ? computeOrthodoxEaster(year)
        : computeWesternEaster(year);
      let date = easter;
      if (/clean monday/.test(nameL)) date = addDaysYmd(easter, -48);
      else if (/ash wednesday/.test(nameL)) date = addDaysYmd(easter, -46);
      else if (/first sunday after carnival/.test(ruleL)) date = addDaysYmd(easter, -42);
      else if (/saturday before carnival/.test(ruleL + " " + nameL)) date = addDaysYmd(easter, -50);
      else if (/shrove|mardi gras|carnival/.test(nameL) || /\bcarnival\b/.test(ruleL))
        date = addDaysYmd(easter, -47);
      else if (/palm sunday|holy week/.test(nameL)) date = addDaysYmd(easter, -7);
      else if (/good friday/.test(nameL)) date = addDaysYmd(easter, -2);
      else if (/easter monday/.test(nameL)) date = addDaysYmd(easter, 1);
      else if (/ascension/.test(nameL)) date = addDaysYmd(easter, 39);
      else if (/whit tuesday/.test(nameL)) date = addDaysYmd(easter, 51);
      else if (/pentecost monday|whit monday|kataklysmos/.test(nameL))
        date = addDaysYmd(easter, 50);
      else if (/pentecost|whit sunday/.test(nameL)) date = addDaysYmd(easter, 49);
      else if (/corpus christi/.test(nameL)) date = addDaysYmd(easter, 60);

      results.push({
        calendar_year: year,
        local_start_date: date,
        local_end_date: date,
        confirmation_status: "confirmed",
        calculation_method: isOrthodox ? "orthodox_computus" : "gregorian_computus",
        sunset_start: false,
      });
      handled = true;
    }

    // 3b. Hijri (Islamic Umm al-Qura tabular via ICU; tagged provisional for moon sighting)
    if (!handled && params.calendarSystem === "hijri") {
      const hijriMonths: Record<string, number> = {
        muharram: 1,
        safar: 2,
        "rabi al-awwal": 3,
        "rabi al-thani": 4,
        "rabi i": 3,
        "rabi ii": 4,
        "jumada al-awwal": 5,
        "jumada al-thani": 6,
        rajab: 7,
        "sha'ban": 8,
        shaban: 8,
        ramadan: 9,
        ramzan: 9,
        shawwal: 10,
        "dhu al-qi'dah": 11,
        "dhu al-qidah": 11,
        "dhu al-hijjah": 12,
      };
      const targets: Array<{ month: number; day: number }> = [];
      const ruleDate = ruleL.match(
        /(\d{1,2})(?:st|nd|rd|th)?(?:\s*-\s*\d{1,2}(?:st|nd|rd|th)?)?\s+(?:day\s+of\s+(?:the\s+)?(?:islamic\s+)?(?:month\s+of\s+)?)?(muharram|safar|rabi(?:'|’)?\s+al-(?:awwal|thani)|rabi\s+(?:i|ii)|jumada(?:'|’)?\s+al-(?:awwal|thani)|rajab|sha(?:'|’)?ban|ramadan|ramzan|shawwal|dhu\s+al-qi(?:'|’)?dah|dhu\s+al-hijjah)\b/
      );
      if (ruleDate) {
        const key = ruleDate[2]!.replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
        const m = hijriMonths[key];
        if (m) targets.push({ month: m, day: Number(ruleDate[1]) });
      }
      if (targets.length === 0) {
        if (/aidilfitri|hari raya puasa|eid al-fitr|idu.?l fitr|ramzan/.test(nameL)) {
          targets.push({ month: 10, day: 1 });
        }
        if (/aidiladha|hari raya haji|eid al-adha|bakrid|idul azha/.test(nameL)) {
          targets.push({ month: 12, day: 10 });
        }
        if (/arafah/.test(nameL)) targets.push({ month: 12, day: 9 });
        if (/islamic new year|muharram/.test(nameL) && !/ashura|arbaeen/.test(nameL)) {
          targets.push({ month: 1, day: 1 });
        }
        if (/ashura/.test(nameL)) targets.push({ month: 1, day: 10 });
        if (/arba/.test(nameL)) targets.push({ month: 2, day: 20 });
        if (/prophet.*birthday|muhammad.*birthday|mawlid|milad/.test(nameL)) {
          targets.push({ month: 3, day: 12 });
        }
        if (/laylat al-qadr/.test(nameL)) targets.push({ month: 9, day: 27 });
        if (/ramadan/.test(nameL) && !/eid al-fitr|ramzan/.test(nameL)) {
          targets.push({ month: 9, day: 1 });
        }
        if (targets.length === 0 && /\beids?\b/.test(nameL)) {
          // Generic "Eid festivals" covers both Eids.
          targets.push({ month: 10, day: 1 }, { month: 12, day: 10 });
        }
      }
      const seenTargets = new Set<string>();
      for (const target of targets) {
        const tk = `${target.month}:${target.day}`;
        if (seenTargets.has(tk)) continue;
        seenTargets.add(tk);
        const hits = scanGregorianYearForCalendarTarget(
          year,
          "islamic-umalqura",
          (p) => p.monthNum === target.month && p.day === target.day
        );
        for (const h of hits) {
          results.push({
            calendar_year: year,
            local_start_date: h,
            local_end_date: h,
            confirmation_status: "provisional",
            calculation_method: "islamic_umalqura_icu",
            sunset_start: true,
            notes: "Subject to local moon sighting confirmation",
          });
        }
      }
      if (targets.length > 0) handled = true;
    }

    // 3c. Hebrew calendar (sunset start; via ICU)
    if (!handled && params.calendarSystem === "hebrew") {
      let targetMonthName = "";
      let targetDay = -1;
      let purim = false;
      if (/rosh hashanah/.test(nameL)) {
        targetMonthName = "tishri";
        targetDay = 1;
      } else if (/yom kippur/.test(nameL)) {
        targetMonthName = "tishri";
        targetDay = 10;
      } else if (/sukkot/.test(nameL)) {
        targetMonthName = "tishri";
        targetDay = 15;
      } else if (/simchat torah/.test(nameL)) {
        targetMonthName = "tishri";
        targetDay = 22;
      } else if (/hanukkah|chanukah/.test(nameL)) {
        targetMonthName = "kislev";
        targetDay = 25;
      } else if (/purim/.test(nameL)) {
        // In leap years Purim is observed in Adar II, never Adar I.
        targetMonthName = "adar";
        targetDay = 14;
        purim = true;
      } else if (/passover|pesach/.test(nameL)) {
        targetMonthName = "nisan";
        targetDay = 15;
      } else if (/shavuot/.test(nameL)) {
        targetMonthName = "sivan";
        targetDay = 6;
      } else if (/yom haatzmaut|israel — independence/.test(nameL)) {
        targetMonthName = "iyar";
        targetDay = 5;
      }
      if (targetMonthName) {
        let hits = scanGregorianYearForCalendarTarget(
          year,
          "hebrew",
          (p) => p.monthName.includes(targetMonthName) && p.day === targetDay
        );
        if (purim) {
          const adarII = scanGregorianYearForCalendarTarget(
            year,
            "hebrew",
            (p) => p.monthName.includes("adar ii") && p.day === targetDay
          );
          const plainAdar = scanGregorianYearForCalendarTarget(
            year,
            "hebrew",
            (p) => p.monthName.trim() === "adar" && p.day === targetDay
          );
          hits = adarII.length > 0 ? adarII : plainAdar;
        }
        if (hits[0]) {
          results.push({
            calendar_year: year,
            local_start_date: hits[0],
            local_end_date: hits[0],
            confirmation_status: "confirmed",
            calculation_method: "hebrew_icu",
            sunset_start: true,
            notes: "Begins at sunset the preceding evening",
          });
          handled = true;
        }
      }
    }

    // 3d. Chinese Lunisolar
    if (!handled && params.calendarSystem === "chinese_lunisolar") {
      const ordWords: Record<string, number> = {
        first: 1,
        second: 2,
        third: 3,
        fourth: 4,
        fifth: 5,
        sixth: 6,
        seventh: 7,
        eighth: 8,
        ninth: 9,
        tenth: 10,
        eleventh: 11,
        twelfth: 12,
        thirteenth: 13,
        fourteenth: 14,
        fifteenth: 15,
        sixteenth: 16,
        seventeenth: 17,
        eighteenth: 18,
        nineteenth: 19,
        twentieth: 20,
      };
      const parseLunarPart = (token: string | undefined): number => {
        if (!token) return -1;
        const t = token.trim().toLowerCase();
        if (ordWords[t]) return ordWords[t]!;
        const digits = t.replace(/^(\d{1,2})(?:st|nd|rd|th)$/, "$1");
        const n = Number(digits);
        return Number.isFinite(n) && n > 0 ? n : -1;
      };
      let mTarget = -1;
      let dTarget = -1;
      const ruleLunar = ruleL.match(
        /\b(\d{1,2}(?:st|nd|rd|th)?|[a-z]+)\s+day\s+of\s+(?:the\s+)?(\d{1,2}(?:st|nd|rd|th)?|[a-z]+)\s+(?:lunar|chinese|tibetan)?\s*month\b/
      );
      if (ruleLunar) {
        dTarget = parseLunarPart(ruleLunar[1]);
        mTarget = parseLunarPart(ruleLunar[2]);
      }
      if (mTarget < 0) {
        if (/lunar new year|chinese new year|spring festival/.test(nameL)) {
          mTarget = 1;
          dTarget = 1;
        } else if (/lantern festival/.test(nameL)) {
          mTarget = 1;
          dTarget = 15;
        } else if (/dragon boat/.test(nameL)) {
          mTarget = 5;
          dTarget = 5;
        } else if (/mid-autumn|chuseok/.test(nameL)) {
          mTarget = 8;
          dTarget = 15;
        } else if (/double ninth/.test(nameL)) {
          mTarget = 9;
          dTarget = 9;
        } else if (/zhuang song|sanyuesan/.test(nameL)) {
          mTarget = 3;
          dTarget = 3;
        } else if (/sisters['’]? meal|\bmiao\b/.test(nameL)) {
          mTarget = 3;
          dTarget = 15;
        }
      }
      if (mTarget > 0 && dTarget > 0) {
        const hits = scanGregorianYearForCalendarTarget(
          year,
          "chinese",
          (p) => p.monthNum === mTarget && p.day === dTarget
        );
        if (hits[0]) {
          results.push({
            calendar_year: year,
            local_start_date: hits[0],
            local_end_date: hits[0],
            confirmation_status: "provisional",
            calculation_method: "chinese_lunisolar_icu",
            sunset_start: false,
            notes: "Calculated from the Chinese lunisolar calendar; local observance may vary",
          });
          handled = true;
        }
      } else if (/qingming/.test(nameL)) {
        // Qingming falls around 4-5 April; store as a short traditional window.
        const start = ymd(year, 4, 4);
        const end = ymd(year, 4, 6);
        results.push({
          calendar_year: year,
          local_start_date: start,
          local_end_date: end,
          confirmation_status: "traditional-window",
          calculation_method: "qingming_solar_window",
          sunset_start: false,
        });
        handled = true;
      }
    }

    // 3d2. Buddhist lunar observances (approximate via the Chinese lunisolar calendar;
    //      local Theravada/Tibetan calendars may differ, so tagged provisional).
    if (!handled && params.calendarSystem === "buddhist") {
      let bMonth = -1;
      let bDay = -1;
      if (/makha bucha|magha puja/.test(nameL)) {
        // Magha Puja follows the Theravada lunar calendar; approximate with an
        // honest February–March window rather than the Chinese month numbering.
        results.push({
          calendar_year: year,
          local_start_date: ymd(year, 2, 1),
          local_end_date: ymd(year, 3, 31),
          confirmation_status: "traditional-window",
          calculation_method: "buddhist_theravada_window",
          sunset_start: false,
          notes: "Magha Puja / Makha Bucha: traditional February–March full-moon window",
        });
        handled = true;
      } else if (/loy krathong|yi peng/.test(nameL)) {
        results.push({
          calendar_year: year,
          local_start_date: ymd(year, 11, 1),
          local_end_date: ymd(year, 11, 30),
          confirmation_status: "traditional-window",
          calculation_method: "thai_lunar_window",
          sunset_start: false,
          notes: "Loy Krathong / Yi Peng: Thai 12th lunar month, typically November",
        });
        handled = true;
      } else if (/buddha['’]s birthday/.test(nameL)) {
        bMonth = 4;
        bDay = 8;
      } else if (/vesak|wesak|waisak|visakha|buddha purnima|buddha jayanti|\bbuddha\b/.test(nameL)) {
        bMonth = 4;
        bDay = 15;
      } else if (/makha bucha|magha puja/.test(nameL)) {
        bMonth = 3;
        bDay = 15;
      } else if (/asalha|candle festival/.test(nameL)) {
        bMonth = 6;
        bDay = 15;
      } else if (/loy krathong|yi peng/.test(nameL)) {
        bMonth = 12;
        bDay = 15;
      } else if (/losar|saga dawa/.test(nameL)) {
        bMonth = /losar/.test(nameL) ? 1 : 4;
        bDay = /losar/.test(nameL) ? 1 : 15;
      }
      if (!handled && bMonth < 0) {
        const ruleLunar = ruleL.match(
          /\b(?:(full moon)|(\d{1,2})(?:st|nd|rd|th)?\s+day)\s+of\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(?:lunar|chinese|tibetan)\s+month\b/
        );
        if (ruleLunar) {
          bMonth = Number(ruleLunar[3]);
          bDay = ruleLunar[2] ? Number(ruleLunar[2]) : 15;
        }
      }
      if (!handled && bMonth > 0) {
        const hits = scanGregorianYearForCalendarTarget(
          year,
          "chinese",
          (p) => p.monthNum === bMonth && p.day === bDay
        );
        if (hits[0]) {
          results.push({
            calendar_year: year,
            local_start_date: hits[0],
            local_end_date: hits[0],
            confirmation_status: "provisional",
            calculation_method: "buddhist_lunar_approx",
            sunset_start: false,
            notes: "Approximate lunar-calendar date; confirm with the local religious calendar",
          });
          handled = true;
        }
      }
    }

    // 3e. Hindu Lunisolar & Tamil Solar
    if (
      !handled &&
      (params.calendarSystem === "hindu_lunisolar" ||
        params.calendarSystem === "tamil")
    ) {
      let tableKey = "";
      let dayOffset = 0;
      const keyText = `${nameL} ${ruleL}`;
      if (/thai pongal|makar sankranti|\bpongal\b/.test(keyText)) tableKey = "thai_pongal";
      else if (/puthandu|tamil new year|vishu|baisakhi|vaisakhi/.test(keyText))
        tableKey = "tamil_puthandu";
      else if (/thaipusam|thai poosam/.test(keyText)) tableKey = "thaipusam";
      else if (/shivaratri/.test(keyText)) tableKey = "maha_shivaratri";
      else if (/\bholi\b/.test(keyText)) tableKey = "holi";
      else if (/ugadi|gudi padwa|telugu new year/.test(keyText)) tableKey = "ugadi";
      else if (/vinayak|ganesh/.test(keyText)) tableKey = "vinayaka_chaturthi";
      else if (/ayudha pooja|ayutha pooja|ayudha puja|ayutha puja/.test(keyText)) {
        tableKey = "vijayadashami";
        dayOffset = -1;
      } else if (/vijayadashami|vijaya dasami|dussehra/.test(keyText))
        tableKey = "vijayadashami";
      else if (/diwali|deepavali/.test(keyText)) tableKey = "deepavali";
      else if (/karthigai deepam|thirukarthigai/.test(keyText))
        tableKey = "karthigai_deepam";
      else if (/krishna jayanthi|janmashtami/.test(keyText))
        tableKey = "krishna_jayanthi";

      const entry = tableKey ? HINDU_TAMIL_TABLE[tableKey]?.[year] : undefined;
      if (entry) {
        const start = dayOffset ? addDaysYmd(entry.start, dayOffset) : entry.start;
        results.push({
          calendar_year: year,
          local_start_date: start,
          local_end_date: entry.end ? addDaysYmd(entry.end, dayOffset) : start,
          confirmation_status: entry.status ?? "provisional",
          calculation_method: "hindu_tamil_panchang_table",
          sunset_start: false,
        });
        handled = true;
      } else {
        // Tamil solar month rules (e.g. "Aadi", "Aippasi", "Panguni") resolve to
        // an honest traditional window rather than an exact date.
        for (const [key, win] of Object.entries(TAMIL_MONTH_WINDOWS)) {
          if (new RegExp(`\\b${key}\\b`).test(ruleL)) {
            const endYear = win.em < win.sm ? year + 1 : year;
            results.push({
              calendar_year: year,
              local_start_date: ymd(year, win.sm, win.sd),
              local_end_date: ymd(endYear, win.em, win.ed),
              confirmation_status: "traditional-window",
              calculation_method: "tamil_month_window",
              sunset_start: false,
              notes: `Approximate Tamil solar month ${key.charAt(0).toUpperCase() + key.slice(1)} window`,
            });
            handled = true;
            break;
          }
        }
      }
    }

    // 3f. Ethiopian fixed solar dates
    if (!handled && params.calendarSystem === "ethiopian") {
      if (/enkutatash/.test(nameL)) {
        const isLeap = year % 4 === 3; // Before Gregorian leap year
        const d = ymd(year, 9, isLeap ? 12 : 11);
        results.push({
          calendar_year: year,
          local_start_date: d,
          local_end_date: d,
          confirmation_status: "confirmed",
          calculation_method: "ethiopian_solar",
          sunset_start: false,
        });
        handled = true;
      } else if (/meskel/.test(nameL)) {
        const d = ymd(year, 9, year % 4 === 3 ? 28 : 27);
        results.push({
          calendar_year: year,
          local_start_date: d,
          local_end_date: d,
          confirmation_status: "confirmed",
          calculation_method: "ethiopian_solar",
          sunset_start: false,
        });
        handled = true;
      } else if (/timkat/.test(nameL)) {
        const d = ymd(year, 1, year % 4 === 0 ? 20 : 19);
        results.push({
          calendar_year: year,
          local_start_date: d,
          local_end_date: d,
          confirmation_status: "confirmed",
          calculation_method: "ethiopian_solar",
          sunset_start: false,
        });
        handled = true;
      }
    }

    // 3f2. Balinese Saka / Pawukon observances (Nyepi and Galungan-Kuningan).
    if (!handled && params.calendarSystem === "balinese") {
      const nyepi = NYEPI_DATES[year];
      if (nyepi && (/\bnyepi\b/.test(nameL) || /\bnyepi\b/.test(ruleL))) {
        if (/day\s+before\s+nyepi|\b(?:eve|day before)\b/.test(nameL + " " + ruleL)) {
          const d = addDaysYmd(nyepi, -1);
          results.push({
            calendar_year: year,
            local_start_date: d,
            local_end_date: d,
            confirmation_status: "provisional",
            calculation_method: "balinese_nyepi_relative",
            sunset_start: false,
            notes: "Day before Nyepi (Nyepi date from the Balinese Saka calendar table)",
          });
          handled = true;
        } else if (/prior\s+to\s+nyepi/.test(ruleL) || /melasti/.test(nameL)) {
          results.push({
            calendar_year: year,
            local_start_date: addDaysYmd(nyepi, -3),
            local_end_date: addDaysYmd(nyepi, -1),
            confirmation_status: "traditional-window",
            calculation_method: "balinese_nyepi_relative",
            sunset_start: false,
            notes: "Melasti purification ceremonies are held in the days before Nyepi",
          });
          handled = true;
        } else {
          results.push({
            calendar_year: year,
            local_start_date: nyepi,
            local_end_date: nyepi,
            confirmation_status: "provisional",
            calculation_method: "balinese_saka_table",
            sunset_start: false,
          });
          handled = true;
        }
      }
      if (
        !handled &&
        (/galungan|kuningan/.test(nameL) || /galungan|kuningan/.test(ruleL))
      ) {
        const dates = GALUNGAN_DATES[year] ?? [];
        for (const g of dates) {
          results.push({
            calendar_year: year,
            local_start_date: g,
            local_end_date: addDaysYmd(g, 10),
            confirmation_status: "provisional",
            calculation_method: "balinese_pawukon_table",
            sunset_start: false,
            notes: "Galungan–Kuningan 10-day observance; Galungan recurs every 210 days",
          });
        }
        if (dates.length > 0) handled = true;
      }
    }

    if (handled) continue;

    // 3g. Midsummer window (Nordic Midsummer weekend, 19–25 June).
    if (/\bmidsummer\b/.test(ruleL) || /\bmidsummer\b/.test(nameL)) {
      results.push({
        calendar_year: year,
        local_start_date: ymd(year, 6, 19),
        local_end_date: ymd(year, 6, 25),
        confirmation_status: "traditional-window",
        calculation_method: "midsummer_window",
        sunset_start: false,
        notes: "Nordic Midsummer weekend window (19–25 June)",
      });
      continue;
    }

    // 3h. Generic Gregorian "New Year" / "New Year's Eve" rules without a month.
    if (
      params.calendarSystem === "gregorian" &&
      /^(?:new year|new year's day|new year's eve)$/.test(ruleL)
    ) {
      const isEve = /eve/.test(ruleL);
      const d = isEve ? ymd(year, 12, 31) : ymd(year, 1, 1);
      results.push({
        calendar_year: year,
        local_start_date: d,
        local_end_date: d,
        confirmation_status: "confirmed",
        calculation_method: "gregorian_fixed",
        sunset_start: false,
      });
      continue;
    }

    // 4. Generic month / month-range / season window (marked traditional-window,
    //    never presented as an exact confirmed date).
    const win = extractMonthWindow(ruleL) ?? extractSeasonWindow(ruleL);
    if (win) {
      const startMonth = win.startMonth;
      const endMonth = win.endMonth;
      const endYear = endMonth < startMonth ? year + 1 : year;
      const startDate = ymd(year, startMonth, 1);
      const endDate = ymd(endYear, endMonth, daysInMonth(endYear, endMonth));
      results.push({
        calendar_year: year,
        local_start_date: startDate,
        local_end_date: endDate,
        confirmation_status: "traditional-window",
        calculation_method: "seasonal_window",
        sunset_start: false,
        notes: `Traditional seasonal window: ${params.dateRule}`,
      });
    }
  }

  return results;
}

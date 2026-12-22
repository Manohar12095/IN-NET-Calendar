import { addDays, format } from "date-fns";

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

function ymd(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function addDaysYmd(baseYmd: string, deltaDays: number): string {
  const [y, m, d] = baseYmd.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return format(addDays(dt, deltaDays), "yyyy-MM-dd");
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
  const julianDate = new Date(Date.UTC(year, month - 1, day));
  const gregorianShift = Math.floor(year / 100) - Math.floor(year / 400) - 2;
  return format(addDays(julianDate, gregorianShift), "yyyy-MM-dd");
}

/** Find nth (1..4 or -1 for last) weekday (0..6) in a given Gregorian month (1..12). */
export function findNthWeekdayInMonth(
  year: number,
  month: number,
  weekday: number,
  ordinal: 1 | 2 | 3 | 4 | -1
): string {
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

export function inferCalendarSystem(name: string, rule: string): string {
  const combined = `${name} ${rule}`.toLowerCase();
  if (/hijri|ramadan|eid al-fitr|eid al-adha|islamic new year|ashura|mawlid|laylat|arafah|arbaeen|muharram|milad|ramzan|bakrid/.test(combined)) {
    return "hijri";
  }
  if (/hebrew|passover|rosh hashanah|yom kippur|hanukkah|purim|shavuot|sukkot|yom haatzmaut/.test(combined)) {
    return "hebrew";
  }
  if (/tamil|pongal|thiruvalluvar|uzhavar|puthandu|thaipusam|thai poosam|aadi|panguni|chithirai|karthigai|margazhi|koovagam/.test(combined)) {
    return "tamil";
  }
  if (/diwali|deepavali|holi|navaratri|navratri|durga puja|dussehra|vijayadashami|ayutha|vinayaka|ganesh|janmashtami|krishna jayanthi|shivaratri|ugadi|gudi padwa|onam|baisakhi|raksha bandhan|chhath|guru purnima|rath yatra|lunar calendar \(hindu/.test(combined)) {
    return "hindu_lunisolar";
  }
  if (/chinese new year|lunar new year|dragon boat|mid-autumn|lantern festival|qingming|double ninth/.test(combined)) {
    return "chinese_lunisolar";
  }
  if (/easter|good friday|ash wednesday|palm sunday|pentecost|ascension|whit monday|shrove|mardi gras|corpus christi/.test(combined)) {
    return "christian";
  }
  if (/vesak|buddha purnima|losar|asalha|magha puja|songkran|kumbal perahera|esala/.test(combined)) {
    return "buddhist";
  }
  if (/gurpurab|guru nanak|bandi chhor/.test(combined)) {
    return "sikh";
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

export function computeAnnualInstancesForRule(params: {
  canonicalName: string;
  dateRule: string;
  calendarSystem: string;
  years?: number[];
}): ComputedAnnualInstance[] {
  const years = params.years ?? [2025, 2026, 2027, 2028, 2029, 2030];
  const nameL = params.canonicalName.toLowerCase();
  const ruleL = params.dateRule.trim().toLowerCase();
  const results: ComputedAnnualInstance[] = [];

  for (const year of years) {
    // 1. Fixed range like "Jan 01", "Dec 25", "Feb 01–07", "01–10 Dec", "14 Mar"
    const m1 = ruleL.match(
      /^([a-z]{3,9})\s+(\d{1,2})(?:\s*[–\-]\s*(?:([a-z]{3,9})\s+)?(\d{1,2}))?$/
    );
    if (m1 && MONTHS[m1[1]!]) {
      const mStart = MONTHS[m1[1]!]!;
      const dStart = Number(m1[2]);
      const mEnd = m1[3] && MONTHS[m1[3]!] ? MONTHS[m1[3]!]! : mStart;
      const dEnd = m1[4] ? Number(m1[4]) : dStart;
      results.push({
        calendar_year: year,
        local_start_date: ymd(year, mStart, dStart),
        local_end_date: ymd(year, mEnd, dEnd),
        confirmation_status: "confirmed",
        calculation_method: "gregorian_fixed",
        sunset_start: false,
      });
      continue;
    }

    const m2 = ruleL.match(
      /^(\d{1,2})(?:\s*[–\-]\s*(\d{1,2}))?\s+([a-z]{3,9})(?:\s+\d{4})?$/
    );
    if (m2 && MONTHS[m2[3]!]) {
      const m = MONTHS[m2[3]!]!;
      const dStart = Number(m2[1]);
      const dEnd = m2[2] ? Number(m2[2]) : dStart;
      results.push({
        calendar_year: year,
        local_start_date: ymd(year, m, dStart),
        local_end_date: ymd(year, m, dEnd),
        confirmation_status: "confirmed",
        calculation_method: "gregorian_fixed",
        sunset_start: false,
      });
      continue;
    }

    // 2. Weekday rules: "First Monday in Sep", "Last Saturday in Mar", "Fourth Thursday in Nov"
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

    // 3. Christian movable computus
    if (params.calendarSystem === "christian") {
      const isOrthodox = /orthodox|kataklysmos/.test(nameL + " " + ruleL);
      const easter = isOrthodox
        ? computeOrthodoxEaster(year)
        : computeWesternEaster(year);
      let date = easter;
      if (/ash wednesday/.test(nameL)) date = addDaysYmd(easter, -46);
      else if (/shrove|mardi gras|carnival/.test(nameL)) date = addDaysYmd(easter, -47);
      else if (/palm sunday/.test(nameL)) date = addDaysYmd(easter, -7);
      else if (/good friday/.test(nameL)) date = addDaysYmd(easter, -2);
      else if (/easter monday/.test(nameL)) date = addDaysYmd(easter, 1);
      else if (/ascension/.test(nameL)) date = addDaysYmd(easter, 39);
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
      continue;
    }

    // 4. Hijri (Islamic Umm al-Qura tabular via ICU; tagged provisional for moon sighting)
    if (params.calendarSystem === "hijri") {
      let targetMonth = -1;
      let targetDay = -1;
      if (/ramadan/.test(nameL)) {
        targetMonth = 9;
        targetDay = 1;
      } else if (/eid al-fitr|idu.?l fitr|ramzan/.test(nameL)) {
        targetMonth = 10;
        targetDay = 1;
      } else if (/arafah/.test(nameL)) {
        targetMonth = 12;
        targetDay = 9;
      } else if (/eid al-adha|bakrid|idul azha/.test(nameL)) {
        targetMonth = 12;
        targetDay = 10;
      } else if (/islamic new year|muharram/.test(nameL)) {
        targetMonth = 1;
        targetDay = 1;
      } else if (/ashura/.test(nameL)) {
        targetMonth = 1;
        targetDay = 10;
      } else if (/arba/.test(nameL)) {
        targetMonth = 2;
        targetDay = 20;
      } else if (/mawlid|milad/.test(nameL)) {
        targetMonth = 3;
        targetDay = 12;
      } else if (/laylat al-qadr/.test(nameL)) {
        targetMonth = 9;
        targetDay = 27;
      }
      if (targetMonth > 0) {
        const hits = scanGregorianYearForCalendarTarget(
          year,
          "islamic-umalqura",
          (p) => p.monthNum === targetMonth && p.day === targetDay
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
        continue;
      }
    }

    // 5. Hebrew calendar (sunset start; via ICU)
    if (params.calendarSystem === "hebrew") {
      let targetMonthName = "";
      let targetDay = -1;
      if (/rosh hashanah/.test(nameL)) {
        targetMonthName = "tishri";
        targetDay = 1;
      } else if (/yom kippur/.test(nameL)) {
        targetMonthName = "tishri";
        targetDay = 10;
      } else if (/sukkot/.test(nameL)) {
        targetMonthName = "tishri";
        targetDay = 15;
      } else if (/hanukkah|chanukah/.test(nameL)) {
        targetMonthName = "kislev";
        targetDay = 25;
      } else if (/purim/.test(nameL)) {
        targetMonthName = "adar";
        targetDay = 14;
      } else if (/passover|pesach/.test(nameL)) {
        targetMonthName = "nisan";
        targetDay = 15;
      } else if (/yom haatzmaut|israel — independence/.test(nameL)) {
        targetMonthName = "iyar";
        targetDay = 5;
      }
      if (targetMonthName) {
        const hits = scanGregorianYearForCalendarTarget(
          year,
          "hebrew",
          (p) => p.monthName.includes(targetMonthName) && p.day === targetDay
        );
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
        }
        continue;
      }
    }

    // 6. Chinese Lunisolar
    if (params.calendarSystem === "chinese_lunisolar") {
      let mTarget = -1;
      let dTarget = -1;
      if (/lunar new year|chinese new year|spring festival/.test(nameL)) {
        mTarget = 1;
        dTarget = 1;
      } else if (/lantern festival/.test(nameL)) {
        mTarget = 1;
        dTarget = 15;
      } else if (/dragon boat/.test(nameL)) {
        mTarget = 5;
        dTarget = 5;
      } else if (/mid-autumn/.test(nameL)) {
        mTarget = 8;
        dTarget = 15;
      }
      if (mTarget > 0) {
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
            confirmation_status: "confirmed",
            calculation_method: "chinese_lunisolar_icu",
            sunset_start: false,
          });
        }
        continue;
      }
    }

    // 7. Hindu Lunisolar & Tamil Solar
    if (
      params.calendarSystem === "hindu_lunisolar" ||
      params.calendarSystem === "tamil"
    ) {
      let tableKey = "";
      if (/thai pongal|makar sankranti|\bpongal\b/.test(nameL)) tableKey = "thai_pongal";
      else if (/puthandu|tamil new year|vishu|baisakhi|vaisakhi/.test(nameL))
        tableKey = "tamil_puthandu";
      else if (/thaipusam|thai poosam/.test(nameL)) tableKey = "thaipusam";
      else if (/shivaratri/.test(nameL)) tableKey = "maha_shivaratri";
      else if (/\bholi\b/.test(nameL)) tableKey = "holi";
      else if (/ugadi|gudi padwa|telugu new year/.test(nameL)) tableKey = "ugadi";
      else if (/vinayak|ganesh/.test(nameL)) tableKey = "vinayaka_chaturthi";
      else if (/vijayadashami|vijaya dasami|dussehra/.test(nameL))
        tableKey = "vijayadashami";
      else if (/diwali|deepavali/.test(nameL)) tableKey = "deepavali";
      else if (/karthigai deepam|thirukarthigai/.test(nameL))
        tableKey = "karthigai_deepam";
      else if (/krishna jayanthi|janmashtami/.test(nameL))
        tableKey = "krishna_jayanthi";

      const entry = tableKey ? HINDU_TAMIL_TABLE[tableKey]?.[year] : undefined;
      if (entry) {
        results.push({
          calendar_year: year,
          local_start_date: entry.start,
          local_end_date: entry.end ?? entry.start,
          confirmation_status: entry.status ?? "provisional",
          calculation_method: "hindu_tamil_panchang_table",
          sunset_start: false,
        });
        continue;
      }
    }

    // 8. Ethiopian fixed solar dates
    if (params.calendarSystem === "ethiopian") {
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
        continue;
      }
      if (/meskel/.test(nameL)) {
        const d = ymd(year, 9, year % 4 === 3 ? 28 : 27);
        results.push({
          calendar_year: year,
          local_start_date: d,
          local_end_date: d,
          confirmation_status: "confirmed",
          calculation_method: "ethiopian_solar",
          sunset_start: false,
        });
        continue;
      }
      if (/timkat/.test(nameL)) {
        const d = ymd(year, 1, year % 4 === 0 ? 20 : 19);
        results.push({
          calendar_year: year,
          local_start_date: d,
          local_end_date: d,
          confirmation_status: "confirmed",
          calculation_method: "ethiopian_solar",
          sunset_start: false,
        });
        continue;
      }
    }
  }

  return results;
}

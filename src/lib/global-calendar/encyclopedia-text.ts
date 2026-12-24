export const KOOVAGAM_EVENT_KEY = "in-tn-kkl-koovagam-koothandavar-festival";

const MONTH_WORD =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const SEASON_WORD = "(?:spring|summer|autumn|fall|winter)";
const WEEKDAY_WORD =
  "(?:Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)";

const MOVABLE_WORD =
  "(?:Easter Sunday|Easter Monday|Good Friday|Holy Saturday|Holy Thursday|Maundy Thursday|Holy Monday|Palm Sunday|Shrove Tuesday|Ash Wednesday|Whit Tuesday|Whit Monday|Corpus Christi|Easter|Carnival(?:\\s+period)?|Advent|Lent|Orthodox(?:\\s+(?:Easter|Lent|Pentecost|calendar))?|Holy Week|Pentecost|Lunar New Year|Chinese New Year|Tibetan New Year|Losar|Saga Dawa|Ramadan|Ramzan|Eid al-Fitr|Eid al-Adha|Bakrid|Diwali|Deepavali|Navaratri|Navratri|Pongal|Onam|Holi|Muharram|Milad-un-Nabi|Vesak|Purim|Passover|Rosh Hashanah|Yom Kippur|Hanukkah|Christmas|Boxing Day|Epiphany|Assumption|All Saints|All Souls|Immaculate Conception|Theophany|Transfiguration|Dormition|Timkat|Meskel|Enkutatash|Nowruz|Navroz|Songkran|Loy Krathong|Yi Peng|New Year(?:'s)?\\s+(?:Day|Eve)|New Year|lunar(?:\\s+calendar)?|new moon|full moon|each new moon(?:\\s+date)?|temple calendar|Tamil month\\s+[A-Za-z]+|Chithirai|Panguni|Vaikasi|Aani|Aadi|Avani|Purattasi|Aippasi|Karthigai|Margazhi|Thai|Maasi|Masi|Midsummer|solstice|equinox|Nyepi|Galungan|Kuningan|Pawukon|Patriots'? Day|Labour Day|Labor Day|Memorial Day|Thanksgiving|Martin Luther King Jr\\.? Day|Presidents'? Day|Veterans Day|Columbus Day|Indigenous Peoples'? Day|Victoria Day|Anzac Day|Waitangi Day|Matariki)";

export function normalizeSlugKey(parts: Array<string | null | undefined>): string {
  return parts
    .filter(Boolean)
    .join("-")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}

export function stripTags(text: string): string {
  return text
    .replace(/\s*\[[A-Z][A-Z0-9 /&.,;:'-]{2,48}\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function classifyCategory(
  section: string,
  name: string,
  desc: string
): {
  category_slug: string;
  official_status: string;
  holiday_scope: string;
  event_type: string;
} {
  const s = section.toUpperCase();
  const base = s.split("-")[0] ?? s;
  const text = `${name} ${desc}`.toLowerCase();

  if (base.startsWith("A") || base === "T") {
    const isUn = /\(un\)|\(unesco\)|\(who|\(fao|\[un\]|\[unesco\]|\[agency\]/i.test(desc);
    return {
      category_slug: isUn ? "international_observance" : "awareness_day",
      official_status: isUn ? "INTERNATIONAL_OBSERVANCE" : "AWARENESS_CAMPAIGN",
      holiday_scope: "none",
      event_type: isUn ? "OBSERVANCE" : "AWARENESS",
    };
  }
  if (base === "U5") {
    const isSport = /\b(?:olympic|paralympic|games|fifa|cup|league|open|roland-garros|wimbledon|finals|tour de france|giro|vuelta|marathon|formula one|endurance|motogp|rally|championships?|esports?)\b/i.test(
      text
    );
    return {
      category_slug: isSport ? "sports_event" : "arts_trade",
      official_status: "RECURRING_ORGANIZER_SERIES",
      holiday_scope: "none",
      event_type: isSport ? "SPORT_EVENT" : "CULTURAL_FESTIVAL",
    };
  }
  if (base === "U6") {
    return {
      category_slug: "religious_festival",
      official_status: "TRADITIONAL_COMMUNITY_EVENT",
      holiday_scope: "none",
      event_type: "RELIGIOUS_OBSERVANCE",
    };
  }
  if (base.startsWith("B") && base !== "B") {
    return {
      category_slug: base === "E1" ? "state_holiday" : "national_holiday",
      official_status: "PUBLIC_HOLIDAY",
      holiday_scope: base === "E1" ? "state" : "national",
      event_type: "PUBLIC_HOLIDAY",
    };
  }
  if (base === "E1") {
    return {
      category_slug: "state_holiday",
      official_status: "PUBLIC_HOLIDAY",
      holiday_scope: "state",
      event_type: "PUBLIC_HOLIDAY",
    };
  }
  if (base === "J1") {
    return {
      category_slug: "sports_event",
      official_status: "RECURRING_ORGANIZER_SERIES",
      holiday_scope: "none",
      event_type: "SPORT_EVENT",
    };
  }
  if (base === "J2" || base === "J3") {
    return {
      category_slug: "arts_trade",
      official_status: "RECURRING_ORGANIZER_SERIES",
      holiday_scope: "none",
      event_type: "CULTURAL_FESTIVAL",
    };
  }
  if (base === "J4" || /solstice|equinox|bloom|aurora|migrat|nesting|whale|foliage|harvest season/i.test(text)) {
    return {
      category_slug: "seasonal_astronomy",
      official_status: "SEASONAL_WINDOW",
      holiday_scope: "none",
      event_type: "SEASONAL",
    };
  }
  if (
    /temple|church|mosque|dargah|eid|ramadan|ramzan|easter|christmas|diwali|deepavali|pongal|thaipusam|thai poosam|shiva|amman|murugan|pooja|puja|perahera|navaratri|navratri|hebrew|hanukkah|vesak|gurpurab|muharram|milad|bakrid|onam|holi|navroz|nowruz|purim|passover/.test(
      text
    )
  ) {
    return {
      category_slug: "religious_festival",
      official_status: "TRADITIONAL_COMMUNITY_EVENT",
      holiday_scope: "none",
      event_type: "RELIGIOUS_OBSERVANCE",
    };
  }
  if (base === "E" || /^[K-O]/.test(base) || base === "C" || base.startsWith("C2") || base.startsWith("D")) {
    return {
      category_slug: "district_festival",
      official_status: "TRADITIONAL_COMMUNITY_EVENT",
      holiday_scope: "none",
      event_type: "REGIONAL_EVENT",
    };
  }
  if (/independence day|national day|republic day|constitution day|statehood day|formation day|liberation day|revolution day/i.test(name)) {
    return {
      category_slug: "national_holiday",
      official_status: "PUBLIC_HOLIDAY",
      holiday_scope: "national",
      event_type: "PUBLIC_HOLIDAY",
    };
  }
  return {
    category_slug: "cultural_festival",
    official_status: "CULTURAL_FESTIVAL",
    holiday_scope: "none",
    event_type: "CULTURAL_FESTIVAL",
  };
}

function isDateishText(inner: string): boolean {
  const t = inner.trim();
  if (!t) return false;
  const lower = t.toLowerCase();
  if (/\b(?:spring|summer|autumn|fall|winter|monsoon|advent|lent|easter|carnival|pentecost|orthodox|lunar|full moon|new moon|midsummer|solstice|equinox)\b/.test(lower)) {
    return true;
  }
  if (/\b(?:chithirai|panguni|aadi|avani|purattasi|aippasi|margazhi|vaikasi|masi|karthigai|tamil month)\b/.test(lower)) {
    return true;
  }
  if (new RegExp(`\\b${MONTH_WORD}\\b`, "i").test(lower)) return true;
  if (new RegExp(`\\b${WEEKDAY_WORD}\\b`, "i").test(lower)) return true;
  if (/\b\d{1,2}\s*[–\-/]\s*\d{1,2}\b/.test(t)) return true;
  return false;
}

export interface DateRuleMatch {
  rule: string;
  index: number;
  length: number;
  score?: number;
}

function cleanRule(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .replace(/^[\s,;:–—-]+/, "")
    .replace(/[\s,;:–—-]+$/, "")
    .replace(/\.$/, "")
    .replace(
      /^(?:in|on|of|during|around|usually|generally|typically|traditionally|often|falls?|occurs?|held|observed|celebrated)\s+(?=(?:early|mid|late|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|spring|summer|autumn|fall|winter|monsoon|\d))/i,
      ""
    )
    .trim();
}

const DATE_QUALIFIER =
  "(?:(?:usually|generally|typically|traditionally|often|around|about|approx\\.?|approximately|on|in|during|through|from|until|by|of|held|observed|celebrated|falls?|occurs?)\\s+)?";
const TAMIL_MONTHS =
  "(?:Chithirai|Panguni|Vaikasi|Aani|Aadi|Avani|Purattasi|Aippasi|Karthigai|Margazhi|Thai|Maasi|Masi)";

export function extractDateRule(text: string): DateRuleMatch | null {
  const source = stripTags(text);
  if (!source) return null;
  const candidates: DateRuleMatch[] = [];
  const push = (rule: string, index: number, length: number, score: number) => {
    const cleaned = cleanRule(rule);
    if (!cleaned || cleaned.length < 2) return;
    candidates.push({ rule: cleaned, index, length, score });
  };
  // Detect a weak date-like word that is actually part of a leading event title
  // before a ";"/dash description (e.g. "Port Harcourt Carnival", "Carnival and
  // Battle of the Oranges", "summer music festivals"). Date context words keep
  // genuine in-clause rules ("during Pongal", "date follows ... Ash Wednesday").
  const isInLeadingTitle = (index: number): boolean => {
    if (index <= 1) return false;
    if (source[index] === "(" || source[index] === "[") return false;
    const sep = source.search(/;|\s+[—–]\s+/);
    if (sep < 0 || index >= sep) return false;
    const before = source.slice(0, index);
    if (
      /(?:[(\[,;:–—-]|\b(?:in|on|during|around|usually|generally|typically|traditionally|often|falls?|occurs?|held|observed|celebrated|follows?|dates?|dated?|according|from|by|through|until|early|mid|late|the|before|after|of|prior|to|since|starting|beginning|fixed|set|announced|scheduled))\s*$/i.test(
        before
      )
    ) {
      return false;
    }
    if (
      /\b(?:dates?|follows?|according\s+to|held|observed|celebrated|announced|scheduled|fixed|set)\b[^;]{0,24}$/i.test(
        before
      )
    ) {
      return false;
    }
    return true;
  };

  // Parenthetical date hints (inherit the specificity of the inner expression)
  const parenRe = /\(([^()]{2,100})\)/g;
  let pm: RegExpExecArray | null;
  while ((pm = parenRe.exec(source))) {
    const inner = pm[1] ?? "";
    const innerMatch = extractDateRule(inner);
    if (innerMatch) {
      // A parenthetical date annotation is clearly attached to the event rather than
      // an in-name movable word (e.g. "Islamic New Year (lunar)").
      push(innerMatch.rule, pm.index, pm[0].length, (innerMatch.score ?? 50) + 20);
    }
  }

  let m: RegExpExecArray | null;

  // Relative weekday rules: "Monday preceding 25 May", "Monday on or before 24 May"
  const relativeWeekdayRe = new RegExp(
    `\\b${WEEKDAY_WORD}\\s+(?:strictly\\s+)?(?:preceding|before|following|after|on\\s+or\\s+before|on\\s+or\\s+after)\\s+\\d{1,2}\\s+${MONTH_WORD}\\b`,
    "gi"
  );
  while ((m = relativeWeekdayRe.exec(source))) push(m[0], m.index, m[0].length, 105);

  // Weekday rules with month
  const weekdayRe = new RegExp(
    `\\b(?:(?:first|second|third|fourth|fifth|last)\\s+${WEEKDAY_WORD}\\s+(?:in|of)\\s+[A-Za-z]+)\\b`,
    "gi"
  );
  while ((m = weekdayRe.exec(source))) push(m[0], m.index, m[0].length, 90);
  // Bare weekday ordinal ("third Monday", "last Sunday")
  const bareWeekdayRe = new RegExp(
    `\\b(?:first|second|third|fourth|fifth|last)\\s+${WEEKDAY_WORD}\\b`,
    "gi"
  );
  while ((m = bareWeekdayRe.exec(source))) push(m[0], m.index, m[0].length, 80);

  // Day before month ("23 April", "around 14 January", "28–29 July")
  const dayMonthRe = new RegExp(
    `\\b${DATE_QUALIFIER}\\d{1,2}(?:\\s*[–\\-/]\\s*\\d{1,2})?\\s+${MONTH_WORD}(?:\\s*[–\\-/]\\s*\\d{1,2}(?:\\s+${MONTH_WORD})?)?`,
    "gi"
  );
  while ((m = dayMonthRe.exec(source))) push(m[0], m.index, m[0].length, 100);

  // Month before day ("February 14")
  const monthDayRe = new RegExp(
    `\\b${DATE_QUALIFIER}${MONTH_WORD}\\s+\\d{1,2}(?:\\s*[–\\-/]\\s*\\d{1,2})?`,
    "gi"
  );
  while ((m = monthDayRe.exec(source))) push(m[0], m.index, m[0].length, 100);

  // Islamic calendar day/month ("12 Rabi al-Awwal", "1–3 Shawwal", "09 Dhu al-Hijjah")
  const islamicDateRe =
    /\b\d{1,2}(?:\s*[–\-]\s*\d{1,2})?\s+(?:Muharram|Safar|Rabi(?:'|’)?\s+al-(?:Awwal|Thani)|Rabi\s+II|Jumada(?:'|’)?\s+al-(?:Awwal|Thani)|Rajab|Sha(?:'|’)?ban|Ramadan|Ramzan|Shawwal|Dhu\s+al-Qi(?:'|’)?dah|Dhu\s+al-Hijjah)\b/gi;
  while ((m = islamicDateRe.exec(source))) push(m[0], m.index, m[0].length, 100);

  // "18th day of the Islamic month of Safar"
  const islamicDayRe =
    /\b\d{1,2}(?:st|nd|rd|th)?\s+day\s+of\s+(?:the\s+)?(?:Islamic\s+)?month\s+of\s+(?:Muharram|Safar|Rabi(?:'|’)?\s+al-(?:Awwal|Thani)|Rabi\s+II|Jumada(?:'|’)?\s+al-(?:Awwal|Thani)|Rajab|Sha(?:'|’)?ban|Ramadan|Ramzan|Shawwal|Dhu\s+al-Qi(?:'|’)?dah|Dhu\s+al-Hijjah)\b/gi;
  while ((m = islamicDayRe.exec(source))) push(m[0], m.index, m[0].length, 100);

  const islamicCalendarRe = /\bIslamic[- ]calendar\s+dates?\b/gi;
  while ((m = islamicCalendarRe.exec(source))) push(m[0], m.index, m[0].length, 30);

  // Ordinal lunar day ("15th day of 8th lunar month", "third day of third lunar month")
  const lunarDayRe =
    /\b(?:\d{1,2}(?:st|nd|rd|th)?|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)\s+day\s+of\s+(?:the\s+)?(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|\d{1,2}(?:st|nd|rd|th)?)\s+(?:(?:lunar|Tibetan|Chinese|Hebrew)\s+)?month\b/gi;
  while ((m = lunarDayRe.exec(source))) push(m[0], m.index, m[0].length, 100);

  // "full moon of 12th lunar month" / "full moon of the third lunar month"
  const fullMoonLunarRe =
    /\b(?:full moon|new moon)\s+of\s+(?:the\s+)?(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|\d{1,2}(?:st|nd|rd|th)?)\s+(?:lunar|Chinese|Tibetan)\s+month\b/gi;
  while ((m = fullMoonLunarRe.exec(source))) push(m[0], m.index, m[0].length, 100);

  // Month/month ranges ("Feb/Mar", "September–October", "July/August")
  const monthRangeRe = new RegExp(
    `\\b(?:${DATE_QUALIFIER})?${MONTH_WORD}\\s*[–\\-/]\\s*${MONTH_WORD}\\b`,
    "gi"
  );
  while ((m = monthRangeRe.exec(source))) push(m[0], m.index, m[0].length, 60);

  // Preposition + month ("in September", "during December")
  const prepMonthRe = new RegExp(
    `\\b(?:in|on|around|during|through|from|until|by|of|usually|generally|typically|traditionally|often)\\s+(?:early\\s+|mid\\s*-?\\s*|late\\s+)?${MONTH_WORD}\\b(?:\\s*[–\\-/]\\s*(?:early\\s+|mid\\s*-?\\s*|late\\s+)?${MONTH_WORD})?`,
    "gi"
  );
  while ((m = prepMonthRe.exec(source))) push(m[0], m.index, m[0].length, 50);

  // Early/mid/late + month
  const qualMonthRe = new RegExp(`\\b(?:early|mid|late)[\\s-]+${MONTH_WORD}\\b`, "gi");
  while ((m = qualMonthRe.exec(source))) push(m[0], m.index, m[0].length, 55);

  // Tamil month names
  const tamilMonthRe = new RegExp(
    `\\b(?:(?:during|in|from)\\s+)?(?:Tamil month\\s+)?${TAMIL_MONTHS}(?:\\s*(?:to|–|-)\\s*(?:mid-?)?${TAMIL_MONTHS})?\\b`,
    "gi"
  );
  while ((m = tamilMonthRe.exec(source))) push(m[0], m.index, m[0].length, 55);

  // Capitalized bare month (full name or abbreviation, e.g. "(Nov, ...)")
  const capMonthRe =
    /\b(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\b/g;
  while ((m = capMonthRe.exec(source))) push(m[0], m.index, m[0].length, 45);

  // Easter computus annotation ("Christian computus")
  const computusRe = /\b(?:Christian\s+computus|computus)\b/gi;
  while ((m = computusRe.exec(source))) push(m[0], m.index, m[0].length, 35);

  // Seasons
  const seasonRe = new RegExp(
    `\\b(?:(?:early|mid|late)[\\s-]+)?${SEASON_WORD}(?:\\s*[–\\-/]\\s*(?:(?:early|mid|late)[\\s-]+)?${SEASON_WORD})?\\b`,
    "gi"
  );
  while ((m = seasonRe.exec(source))) {
    if (m[0].toLowerCase() === "fall" && m.index > 0 && !/\b(?:in|during|through|from|early|mid|late)\s+$/i.test(source.slice(0, m.index))) {
      continue;
    }
    if (isInLeadingTitle(m.index)) continue;
    push(m[0], m.index, m[0].length, 40);
  }
  const prepSeasonRe = /\b(?:in|during|through|from|the)\s+(?:the\s+)?(?:spring|summer|autumn|winter|monsoon|harvest)\b/gi;
  while ((m = prepSeasonRe.exec(source))) {
    if (isInLeadingTitle(m.index)) continue;
    push(m[0], m.index, m[0].length, 38);
  }
  const monsoonRe = /\bmonsoon(?:\s+season)?\b/gi;
  while ((m = monsoonRe.exec(source))) {
    if (isInLeadingTitle(m.index)) continue;
    push(m[0], m.index, m[0].length, 35);
  }

  // Movable/religious date phrases
  const movableRe = new RegExp(`\\b${MOVABLE_WORD}\\b`, "gi");
  while ((m = movableRe.exec(source))) {
    if (isInLeadingTitle(m.index)) continue;
    const weak = /^(?:lunar|new moon|full moon|each new moon|temple calendar)/i.test(m[0]);
    push(m[0], m.index, m[0].length, weak ? 15 : 30);
  }

  if (candidates.length === 0) return null;
  // Specificity-based selection: explicit day+month > relative weekday > weekday rule
  // > parenthetical explicit date > month range > month > season > movable > bare lunar.
  candidates.sort(
    (a, b) =>
      (b.score ?? 0) - (a.score ?? 0) || a.index - b.index || b.length - a.length
  );
  return candidates[0] ?? null;
}

const RULE_KEYWORD_RE =
  /\b(?:annual(?:ly)?|yearly|biennial|triennial|quadrennial|periodic|every\s+(?:year|two|three|four|other)|each\s+year|once\s+in|date[s]?\s+(?:announced|set|vary|varies|depend|depends|confirmed|by)|organi[sz]ers?|schedules?|subject\s+to|when\s+scheduled|as\s+scheduled|day\s+before|day\s+after|days?\s+after|prior\s+to|week\s+before|week\s+after|weekend|full\s+moon|new\s+moon|monsoon|harvest|spring|summer|autumn|fall|winter)\b/i;

export function isDateLikeRule(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (RULE_KEYWORD_RE.test(t)) return true;
  return extractDateRule(t) !== null;
}

const META_CLAUSE_RE =
  /^(?:the above|note\b|notes?\b|source\b|sources\b|exact\b|consult\b|check\b|verify\b|confirm\b|see\b|important\b|caution\b|coverage\b|purpose\b|definition\b|version\b|these\b|this\b|they\b|it\s+is\b|it\s+was\b|inclusion\b|the\s+inclusion\b|the\s+districts\b|each\s+item\b|where\b|if\b|always\b|avoid\b|do not\b|not every\b|entries\b|listed\b|dates?\b|schedules?\b|timings?\b|programme\b|organi[sz]ers?\s+(?:set|announce|publish)\b|temple notices\b|each\s+(?:village|town|locality|municipality|community|organizer|temple|country|state|region)\b|local\s+(?:governments?|authorities|committees?|organi[sz]ers?|councils?|bodies|groups?|name-day|temple|village|river|hill|agricultural|show|calendar|traditional)\b|weather-dependent\b|avoid publishing\b|record only\b|do not publish\b|should not\b|must not\b|some\s+are\b|they\s+are\b|a\s+cultural\b|state\s+formation\b|provincial\s+and\b|regional\s+show\b|bank-holiday\b|bihu\s+dates\b|community\s+rituals\b|island\s+and\s+mainland\b|dinka,\s*nuer\b|province-level\b|provincial\s+and\s+district-level\b|matariki-related\b|calgary\s+stampede\s+is\s+already\b|no\s+single\b|annual\s+temple\s+festivals\b|village\s+mariamman\b|festival\s+dates\b|public\s+holiday\b|religious\s+observances\b|india\s+uses\b|orthodox,\s*catholic\b|many\s+festivals\b|most\s+festivals\b|the\s+date\s+is\s+fixed\b|the\s+ceremonial\s+start\b|the\s+official\s+2027\b|the\s+festival'?s\b|the\s+recurring\b|treat\s+the\b|dates\s+vary\b|date\s+varies\b|dates\s+are\s+organizer\b|organizer\s+dates\b|edition\s+dates\b|ticketed\b|family-arranged\b|family\/community-specific\b|irregular\b|when\s+scheduled\b|when\s+organized\b|as\s+described\b|subject\s+to\b|depending\s+on\b|according\s+to\s+the\b|varies\s+by\b|vary\s+by\b|rotates?\b|provincial\s+and\s+territorial\b|regional\s+festivals\b|regional\s+show\b|local\s+events\b|temple\s+notices\b|community\s+events\b|community\s+and\s+church\b|cultural\s+and\s+traditional\b|harvest\s+and\s+cultural\b|local\s+harvest\b|island\s+cultural\b|local\s+island\b|nuclear\b)/i;

const META_SUBSTRING_RE =
  /\b(?:varies|vary by|depends? on|determined by|announced by|set by|confirmed by|published by|check (?:the|with|local)|consult (?:the|with|local)|verify (?:the|with|local)|determine (?:the|exact) dates?|is locally announced|are locally announced|should be checked|must be checked)\b/i;

const META_ALWAYS_RE =
  /\b(?:dates?\s+differ(?:s)?|differ(?:s)?\s+by\s+state|var(?:y|ies)\s+by\s+state|holiday\s+date\s+differs?|substitution\s+rules?|issued\s+by\s+the\s+government|notifications?\s+may\s+depend|are\s+public\s+holidays?\s+and\s+vary|holidays?\s+also\s+apply|vary\s+among\s+communities|varies\s+among\s+communities|may\s+be\s+declared\s+by|special\s+non-working\s+days?|follow(?:s)?\s+(?:the\s+)?(?:hijri|islamic|hebrew|lunar|church|religious|local|western|orthodox)\s+calendar|are\s+based\s+on\s+the\s+(?:hijri|islamic|hebrew|lunar|church|religious|maori|māori)\b|holidays?\s+are\s+lunar|observances?\s+follow\s+the\s+hijri|family\/community-specific|not\s+fixed\s+public\s+festivals?|locality-specific|records?\s+to\s+add\s+separately|state\s+laws?\s+determine|signature\s+observances\s+include|are\s+community\s+and\s+religious\s+events?|stick-chart|island-level\s+fatele|traditional\s+church\s+and\s+village|are\s+locally\s+scheduled|are\s+family-arranged|no\s+annual\s+district-wide\s+date|is\s+indexed\s+in\s+version|indexed\s+elsewhere|are\s+significant\s+(?:for|in)|are\s+local\s+calendar\s+events?|are\s+periodic\s+international\s+events?|hold\s+their\s+own|date\s+is\s+nationally\s+set|nationally\s+set|anniversaries?\s+may\s+have|dates?\s+var(?:y|ies)|festivals?\s+var(?:y|ies)|notified\s+by|public\s+holidays?\s+may\s+be\s+shifted|under\s+national\s+law|are\s+partly\s+[^.]{0,30}dependent|rest\s+days\s+and\s+local\s+celebrations\s+differ|celebrations\s+differ|city-specific|states?\s+may\s+declare|may\s+declare\s+additional|is\s+tied\s+to\s+the\s+[^.]{0,30}calendar|^islamic\s+dates\b|^hindu\s+dates\b|^koovagam\s+(?:is|belongs|lies)\b|koovagam\s+is\s+in\s+kallakurichi|means\s+(?:a|an|the)\b|legal\/government\s+status|government\s+sets\s+annual\s+workday\s+substitutions?|workday\s+substitutions?|public-holiday\s+rules|dates?\s+shift\s+in\s+gregorian|observances\s+begin\s+at\s+sunset|have\s+additional\s+local\s+public\s+holidays?|island-specific\s+mosque|minority-community\s+observances|follow\s+distinct\s+calendars|community-specific\s+sources|capture\s+them\s+only|^eid\s+holidays\s+and\s+islamic\s+observances\b|use\s+official\s+[^.;]{0,40}calendar\s+for\s+correct\s+event\s+timing|is\s+held\s+in\s+[^.;]{2,24},\s*not\s+[A-Z][a-z]+|cattle-related\s+observances|(?:local|surrounding|island-specific|minority-community|regional|provincial)\b[^.;]{0,50}\bobservances\b)\b/i;

const META_MODAL_RE =
  /\b(?:must|should|cannot)\s+(?:be|not|have|include|vary|differ|change|affect|extend|depend|follow|require|checked|verified|documented|stored|recorded|consulted|used|treated|kept|published|announced|set|determined)\b|\bneed(?:s)?\s+to\s+be\b|\b(?:are|is)\s+organized\s+by\s+(?:local|the\s+local)\b|\bcan\s+change\s+significantly\b|\b(?:are|is)\s+not\s+(?:a|an|the)\s+(?:general\s+)?(?:public\s+)?(?:holiday|event|festival)\b/i;

export function isMetaClause(text: string): boolean {
  const t = stripTags(text).replace(/^[•\-\s]+/, "").trim();
  if (!t || t.length < 3) return true;
  if (!/[A-Za-zÀ-ÿ]/.test(t)) return true;
  if (/^[“"].*?[”"]\s+means\b/i.test(t)) return true;
  if (/^observances$/i.test(t)) return true;
  if (META_CLAUSE_RE.test(t)) return true;
  if (META_ALWAYS_RE.test(t)) return true;
  if (META_MODAL_RE.test(t)) return true;
  if (/^\d{1,2}\s+[A-Za-z]+\s+(?:is|are)\s+(?:a|an)\s+commonly\s+cited\b/i.test(t)) return true;
  if (/\bis (?:primarily |in |mainly )?[^.;]{2,60},\s*not\b/i.test(t)) return true;
  if (/,\s*not\s+(?:a|an|the)\s+[a-z]/i.test(t)) return true;
  if (/\bavoid publishing\b|\bdo not publish\b|\bdo not create\b|\brecord only\b|\bnot an event\b|\bis not an event\b/i.test(t)) {
    return true;
  }
  if (t.length < 130 && META_SUBSTRING_RE.test(t) && !/\b(?:festival|fair|fest|celebration|carnival|parade|procession|holiday|day|games|exhibition|show|market|season)\b/i.test(t)) {
    return true;
  }
  return false;
}

const GENERIC_TITLE_RE =
  /^(?:state|local|regional|national|various|other|several|multiple|many|some|most|the)\b[^;]{0,90}\b(?:festivals|events|celebrations|programmes|programs|observances|holidays|activities|leads|examples|additions)\b(?:\s+(?:where|when|if)\s+(?:scheduled|organized|held|announced))?\.?$/i;

export function cleanTitle(raw: string): string {
  let t = stripTags(raw)
    .replace(/^[•\-\s]+/, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s,;:–—-]+/, "")
    .replace(/[\s,;:–—-]+$/, "")
    .replace(/\.+$/, "")
    .trim();
  // Drop trailing explanatory verbs that are not part of an event name
  t = t
    .replace(/\s+(?:is|are)\s+(?:already|lunar|variable|observed|held|celebrated|announced|scheduled|determined|primarily|mainly|especially|particularly|generally|typically|normally|usually|often|traditionally|associated|listed|included|recorded|treated|organized|organised|arranged|family-arranged|weather-dependent|seasonal|specific|not|in|on|at|around|during|a\s+commonly|community|locality|locally|public|open|set|a|an|the|one|periodic|international|significant|local|calendar|hosted|widely)\b.*$/i, "")
    .replace(/\s+(?:may|might|can|could|will|would|should)\b.*$/i, "")
    .replace(/\s+(?:falls?|occurs?|begins?|starts?|takes? place)\s+(?:in|on|around|during|near|between|into)\b.*$/i, "")
    .replace(/\s+(?:begin|begins|start|starts|culminate|culminates)\s+(?:in|on|around|during|at)\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|spring|summer|autumn|winter|late|early|mid|\d).*$/i, "")
    .replace(/\s+(?:often|usually|generally|typically|traditionally)\s+(?:in|on|around|during)\b.*$/i, "")
    .replace(/\s+(?:when|where)\s+(?:scheduled|organized|held|announced)\b.*$/i, "")
    .replace(/\s+where\s+scheduled\b.*$/i, "")
    .replace(/\s+(?:has|have)\s+.*$/i, "")
    .replace(/\s+follow(?:s)?\s+.*$/i, "")
    .replace(/\s+observed\s+(?:together\s+)?by\b.*$/i, "")
    .replace(/\s+in\s+places\s+such\s+as\b.*$/i, "")
    .replace(/\s+at\s+the\s+high-altitude\b.*$/i, "")
    .replace(/\s+(?:varies|differs?|depends?)\s+.*$/i, "")
    // Keep proper nouns such as "Karlovy Vary International Film Festival".
    .replace(/\s+vary\s+.*$/, "")
    .replace(/\s+(?:include|includes|including)\s+.*$/i, "")
    .replace(/\s+(?:generally\s+)?spans?\b.*$/i, "")
    .replace(/\s+only\s+once\b.*$/i, "")
    .replace(/\s+and\s+(?:several|various|other|many|numerous|related|community|local|regional)\b.*$/i, "")
    .replace(/\s*:\s*$/, "")
    .trim();
  // Remove an unbalanced opening parenthesis left after truncation
  t = t.replace(/\s*\([^)]*$/, "").trim();
  if (t.length > 140) {
    const cut = t.slice(0, 140);
    const lastSpace = cut.lastIndexOf(" ");
    t = (lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trim();
  }
  t = t.replace(/[\s,;:]+$/, "");
  t = t.replace(/\s+(?:usually|generally|typically|traditionally|often|around|about|in|on|at|during|for|of|and|or|with|the|to|by)$/i, "").trim();
  return t;
}

export function splitAliases(title: string): { canonical: string; aliases: string[] } {
  const parts = title
    .split(/\s+\/\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) return { canonical: title.trim(), aliases: [] };
  const canonical = parts[0]!;
  const aliases = parts.slice(1);
  return { canonical, aliases };
}

export function isAcceptableTitle(title: string, fullText: string): boolean {
  const t = title.trim();
  if (t.length < 3 || t.length > 150) return false;
  if (!/[A-Za-zÀ-ÿ]/.test(t)) return false;
  if (/^[-=_.\s]+$/.test(t)) return false;
  if (/^(?:section|volume|part|appendix)\b/i.test(t)) return false;
  if (/^(?:note|source|sources|scope|location|locations|date rule|date status|type|calendar treatment|purpose|definition|coverage|version|important|caution|province-level|provincial|community|local|regional|national|state|state-level|coastal|traditional|island-level|islamic|christian|hindu|muslim|jewish|buddhist|sikh|various|other|several|multiple|many|some|most|rural|village|urban|municipal|district-level|neighbourhood|neighborhood)\b[^;]{0,120}\b(?:festivals|events|celebrations|programmes|programs|observances|holidays|activities|leads|examples|additions|are|is|may|can|must|should|have|include|vary|differ|change|require|depend|follow)\b/i.test(t)) {
    return false;
  }
  if (/^(?:regional|coastal|traditional|local|state-level|island-level|provincial|community|rural|village|urban|municipal|district-level|neighbourhood|neighborhood|islamic\s+(?:lunar\s+)?(?:observances?|events?|holidays?|festivals?|calendar|occasions?))\b/i.test(t)) {
    return false;
  }
  if (/^(?:note|source|sources|scope|location|locations|date rule|date status|type|calendar treatment|purpose|definition|coverage|version|important|caution)\b/i.test(t)) {
    return false;
  }
  if (/^(?:is|are|was|were|has|have|had|each|it)\b/i.test(t)) {
    return false;
  }
  if (isMetaClause(t)) return false;
  if (GENERIC_TITLE_RE.test(t)) return false;
  if (/\b(?:weather-dependent|avoid publishing|should not be published|must not be published|do not publish)\b/i.test(t)) {
    return false;
  }
  if (/\balready\s+(?:included|mentioned)\s+in\s+version\b|\bduplicate-check\b/i.test(fullText)) {
    return false;
  }
  if (/\bdo not create one generic\b/i.test(fullText)) {
    return false;
  }
  if (/\b(?:dates?\s+and\s+venue\s+rotate|venue\s+rotate)\b/i.test(t)) {
    return false;
  }
  if (/\b(?:at|on)\s+announced\s+dates?\b|\bas\s+scheduled\b/i.test(t)) {
    return false;
  }
  // Lowercase fragments are descriptive leads/statements rather than event names
  // ("sailing, fishing", "tribal feasts", "literary, arts and heritage events").
  if (
    /^[a-z]/.test(t) &&
    (t.split(/\s+/).length <= 4 ||
      /^monthly\b/.test(t) ||
      /\b(?:festivals?|events?|celebrations?|seasons?|shows?|fairs?|programmes?|programs?|holidays?|feasts?|observances?|calendar|cycles?|exhibitions?|days?|carnival|traditions?|ceremonies?|gatherings?|activities?|leads?)\b/i.test(
        t
      ))
  ) {
    return false;
  }
  // Reject long sentence-like fragments
  if (t.length > 90 && /\.\s/.test(fullText) && /^(?:the|this|these|each|many|some|most|local|state|national|in|when|if|for|with|by)\b/i.test(t)) {
    return false;
  }
  return true;
}

function findSentenceCut(text: string): number {
  const re = /\.\s+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const before = text.slice(0, m.index);
    const token = before.trimEnd().split(/\s+/).pop() ?? "";
    // Do not cut at abbreviation/initial periods ("Dr.", "B.R.", "St.", "No.").
    if (/^(?:Dr|St|Mr|Mrs|Ms|Prof|Sr|Jr|No|Mt|Ft|vs|etc|[A-Z])$/i.test(token)) continue;
    if (/^(?:[A-Za-z]\.)+[A-Za-z]$/.test(token)) continue;
    return m.index;
  }
  return -1;
}

export function titleFromRight(
  rightRaw: string,
  dateMatch: DateRuleMatch | null,
  opts: { cutAtDate: boolean; cutAtComma?: boolean }
): string {
  const right = stripTags(rightRaw).trim();
  let cut = right.length;

  const semi = right.indexOf(";");
  if (semi > 0) cut = Math.min(cut, semi);
  const sentence = findSentenceCut(right);
  if (sentence > 0) cut = Math.min(cut, sentence);
  const parenRe = /\(([^()]{2,100})\)/g;
  let pm: RegExpExecArray | null;
  while ((pm = parenRe.exec(right))) {
    if (isDateishText(pm[1] ?? "") && pm.index > 2) {
      cut = Math.min(cut, pm.index);
      break;
    }
  }
  if (opts.cutAtDate && dateMatch && dateMatch.index > 2) {
    const before = right.slice(0, dateMatch.index);
    const prep = before.match(
      /(?:^|\s)(?:in|on|at|around|during|through|from|by|usually|generally|typically|traditionally|each|every)\s+$/i
    );
    const strongRule =
      /\d|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(?:spring|summer|autumn|fall|winter|monsoon|easter|carnival period|advent|lent|pentecost|orthodox|lunar|full moon|new moon|nyepi|galungan|pawukon)\b/i.test(
        dateMatch.rule
      );
    if (prep || strongRule) {
      let dIdx = dateMatch.index;
      if (prep) {
        dIdx = before.length - prep[0].length;
        if (dIdx < 0) dIdx = 0;
        if (before[dIdx] === " ") dIdx += 1;
      }
      cut = Math.min(cut, dIdx);
    }
  }
  if (opts.cutAtComma !== false) {
    const comma = right.indexOf(",");
    if (comma > 2) {
      const beforePart = right.slice(0, comma).trim();
      const afterPart = right.slice(comma + 1).trim();
      const afterIsDescription =
        /^(?:a|an|the|which|with|in|on|at|for|by|from|dates?|and|or|plus|typically|usually|often|held|celebrated|observed|including|featuring|organized|organised|annual|mostly|mainly)\b/i.test(
          afterPart
        );
      if (afterIsDescription || beforePart.split(/\s+/).length >= 2) {
        cut = Math.min(cut, comma);
      }
    }
  }
  // Cut at a slash followed by a lowercase description ("Fête le Vin / wine events").
  const slashLower = right.search(/\s+\/\s+[a-z]/);
  if (slashLower > 2) cut = Math.min(cut, slashLower);
  let title = cleanTitle(right.slice(0, cut));
  if (!title && dateMatch && dateMatch.index > 2) {
    title = cleanTitle(right.slice(0, dateMatch.index));
  }
  if (!title) title = cleanTitle(right.slice(0, 120));
  return title;
}

export function firstClause(text: string): string {
  const cleaned = stripTags(text).replace(/\s+/g, " ").trim();
  const semi = cleaned.indexOf(";");
  if (semi > 0) return cleaned.slice(0, semi).trim();
  const period = cleaned.search(/\.\s/);
  if (period > 0) return cleaned.slice(0, period).trim();
  return cleaned;
}

export function isKoovagamFestivalName(name: string): boolean {
  const n = name.toLowerCase();
  if (!n.includes("koovagam")) return false;
  if (n.includes("puthandu") || n.includes("tamil new year")) return false;
  return /koothandavar|thiruvizha|festival/.test(n);
}

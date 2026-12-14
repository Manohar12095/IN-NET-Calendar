import * as chrono from "chrono-node";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import type { UrgencyLevel } from "@/types/database";

export interface ParsedQuickAddResult {
  rawText: string;
  title: string;
  dueAt: string | null;
  dueTimeSet: boolean;
  urgency: UrgencyLevel;
  urgencyIsManual: boolean;
  categoryName: string | null;
  rrule: string | null;
  needsLlmFallback: boolean;
  parsedTokens: {
    urgencyToken: string | null;
    categoryToken: string | null;
    dateText: string | null;
    recurrenceText: string | null;
  };
}

const URGENCY_TOKEN_REGEX = /(?:^|\s)!(emergency|high|medium|low)\b/i;
const CATEGORY_TOKEN_REGEX = /(?:^|\s)#([a-zA-Z0-9_-]{1,40})\b/;
const AT_TIME_TOKEN_REGEX = /(?:^|\s)@(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/i;

const RECURRENCE_PATTERNS: Array<{ regex: RegExp; rrule: string }> = [
  { regex: /\b(?:every\s+day|daily)\b/i, rrule: "FREQ=DAILY" },
  { regex: /\b(?:every\s+weekday|weekdays)\b/i, rrule: "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR" },
  { regex: /\b(?:every\s+week|weekly)\b/i, rrule: "FREQ=WEEKLY" },
  { regex: /\b(?:every\s+month|monthly)\b/i, rrule: "FREQ=MONTHLY" },
  { regex: /\b(?:every\s+year|yearly|annually)\b/i, rrule: "FREQ=YEARLY" },
  { regex: /\bevery\s+monday\b/i, rrule: "FREQ=WEEKLY;BYDAY=MO" },
  { regex: /\bevery\s+tuesday\b/i, rrule: "FREQ=WEEKLY;BYDAY=TU" },
  { regex: /\bevery\s+wednesday\b/i, rrule: "FREQ=WEEKLY;BYDAY=WE" },
  { regex: /\bevery\s+thursday\b/i, rrule: "FREQ=WEEKLY;BYDAY=TH" },
  { regex: /\bevery\s+friday\b/i, rrule: "FREQ=WEEKLY;BYDAY=FR" },
  { regex: /\bevery\s+saturday\b/i, rrule: "FREQ=WEEKLY;BYDAY=SA" },
  { regex: /\bevery\s+sunday\b/i, rrule: "FREQ=WEEKLY;BYDAY=SU" },
];

export function parseQuickAddLocally(
  input: string,
  timezone = "UTC",
  referenceNow = new Date()
): ParsedQuickAddResult {
  let working = input.trim();
  let urgency: UrgencyLevel = "medium";
  let urgencyIsManual = false;
  let urgencyToken: string | null = null;

  const urgMatch = working.match(URGENCY_TOKEN_REGEX);
  if (urgMatch && urgMatch[1]) {
    urgency = urgMatch[1].toLowerCase() as UrgencyLevel;
    urgencyIsManual = true;
    urgencyToken = `!${urgMatch[1].toLowerCase()}`;
    working = working.replace(urgMatch[0], " ").trim();
  }

  let categoryName: string | null = null;
  let categoryToken: string | null = null;
  const catMatch = working.match(CATEGORY_TOKEN_REGEX);
  if (catMatch && catMatch[1]) {
    categoryName = catMatch[1];
    categoryToken = `#${catMatch[1]}`;
    working = working.replace(catMatch[0], " ").trim();
  }

  // Normalize @5pm -> 5pm so chrono-node parses inline @time tokens cleanly
  working = working.replace(AT_TIME_TOKEN_REGEX, " $1 ").replace(/\s+/g, " ").trim();

  let rrule: string | null = null;
  let recurrenceText: string | null = null;
  for (const pat of RECURRENCE_PATTERNS) {
    const m = working.match(pat.regex);
    if (m) {
      rrule = pat.rrule;
      recurrenceText = m[0];
      break;
    }
  }

  // Run chrono-node using wall-clock reference in the user's timezone
  const zonedRef = toZonedTime(referenceNow, timezone);
  const chronoResults = chrono.parse(working, zonedRef, { forwardDate: true });

  let dueAt: string | null = null;
  let dueTimeSet = false;
  let dateText: string | null = null;

  const first = chronoResults[0];
  if (first) {
    dateText = first.text;
    const parsedWallDate = first.start.date();
    dueTimeSet =
      first.start.isCertain("hour") || first.start.isCertain("minute");

    const yyyy = String(parsedWallDate.getFullYear()).padStart(4, "0");
    const mm = String(parsedWallDate.getMonth() + 1).padStart(2, "0");
    const dd = String(parsedWallDate.getDate()).padStart(2, "0");
    const hh = dueTimeSet
      ? String(parsedWallDate.getHours()).padStart(2, "0")
      : "23";
    const min = dueTimeSet
      ? String(parsedWallDate.getMinutes()).padStart(2, "0")
      : "59";
    const ss = "00";

    const utcDate = fromZonedTime(`${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`, timezone);
    dueAt = utcDate.toISOString();

    const startIdx = first.index;
    const endIdx = startIdx + first.text.length;
    working = `${working.slice(0, startIdx)} ${working.slice(endIdx)}`;
  }

  if (recurrenceText && !dateText) {
    working = working.replace(recurrenceText, " ");
  }

  const title = working.replace(/\s+/g, " ").trim() || input.trim();

  // Suggest LLM fallback only if text looks ambiguous (has temporal/action cues that failed local parse)
  const looksTemporalOrComplex =
    /\b(next|after|before|until|every|sprint|quarter|remind|schedule|block|reschedule)\b/i.test(
      input
    );
  const needsLlmFallback = !dueAt && !rrule && looksTemporalOrComplex;

  return {
    rawText: input,
    title,
    dueAt,
    dueTimeSet,
    urgency,
    urgencyIsManual,
    categoryName,
    rrule,
    needsLlmFallback,
    parsedTokens: {
      urgencyToken,
      categoryToken,
      dateText,
      recurrenceText,
    },
  };
}

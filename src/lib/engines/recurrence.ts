import { RRule, rrulestr } from "rrule";
import { fromZonedTime, toZonedTime } from "date-fns-tz";

export interface RecurrenceExpansionInput {
  startAtUtc: string;
  endAtUtc?: string | null;
  rruleString: string | null;
  timezone: string;
  rangeStartUtc: string;
  rangeEndUtc: string;
  exceptions?: string[] | null;
  maxOccurrences?: number;
}

export interface ExpandedOccurrence {
  occurrenceStartUtc: string;
  occurrenceEndUtc: string | null;
  isRecurring: boolean;
}

function toWallClockProxy(utcDate: Date, timezone: string): Date {
  const zoned = toZonedTime(utcDate, timezone);
  return new Date(
    Date.UTC(
      zoned.getFullYear(),
      zoned.getMonth(),
      zoned.getDate(),
      zoned.getHours(),
      zoned.getMinutes(),
      zoned.getSeconds(),
      zoned.getMilliseconds()
    )
  );
}

function wallProxyToUtc(wallProxy: Date, timezone: string): Date {
  const yyyy = String(wallProxy.getUTCFullYear()).padStart(4, "0");
  const mm = String(wallProxy.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(wallProxy.getUTCDate()).padStart(2, "0");
  const hh = String(wallProxy.getUTCHours()).padStart(2, "0");
  const min = String(wallProxy.getUTCMinutes()).padStart(2, "0");
  const ss = String(wallProxy.getUTCSeconds()).padStart(2, "0");
  return fromZonedTime(`${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`, timezone);
}

// Frequencies at DAILY or coarser; sub-daily rules can expand to millions of
// occurrences inside a single range window and are not supported by the UI.
const MAX_ALLOWED_RRULE_FREQ = RRule.DAILY;
const MAX_RRULE_COUNT = 1000;
const MAX_RRULE_LENGTH = 500;

export function validateRRule(rruleString: string): {
  valid: boolean;
  humanReadable?: string;
  error?: string;
} {
  try {
    const clean = rruleString.trim().replace(/^RRULE:/i, "");
    if (!clean) {
      return { valid: false, error: "RRULE is empty" };
    }
    if (clean.length > MAX_RRULE_LENGTH) {
      return { valid: false, error: "RRULE is too long" };
    }
    const parsed = rrulestr(clean);
    if (!(parsed instanceof RRule)) {
      return { valid: false, error: "RRULE must describe a single recurrence rule" };
    }
    if (parsed.options.freq > MAX_ALLOWED_RRULE_FREQ) {
      return {
        valid: false,
        error: "Recurrence frequency must be daily, weekly, monthly or yearly",
      };
    }
    if (
      typeof parsed.options.count === "number" &&
      parsed.options.count > MAX_RRULE_COUNT
    ) {
      return {
        valid: false,
        error: `Recurrence count cannot exceed ${MAX_RRULE_COUNT}`,
      };
    }
    return {
      valid: true,
      humanReadable: parsed.toText(),
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Invalid RRULE string",
    };
  }
}

export function expandRRuleInRange({
  startAtUtc,
  endAtUtc,
  rruleString,
  timezone,
  rangeStartUtc,
  rangeEndUtc,
  exceptions,
  maxOccurrences = 400,
}: RecurrenceExpansionInput): ExpandedOccurrence[] {
  const startDate = new Date(startAtUtc);
  const rangeStart = new Date(rangeStartUtc);
  const rangeEnd = new Date(rangeEndUtc);
  const durationMs = endAtUtc
    ? Math.max(0, new Date(endAtUtc).getTime() - startDate.getTime())
    : 0;

  if (!rruleString || rruleString.trim().length === 0) {
    const effectiveEndMs = startDate.getTime() + durationMs;
    const overlaps =
      effectiveEndMs >= rangeStart.getTime() &&
      startDate.getTime() <= rangeEnd.getTime();
    if (!overlaps) return [];
    return [
      {
        occurrenceStartUtc: startDate.toISOString(),
        occurrenceEndUtc: endAtUtc ? new Date(effectiveEndMs).toISOString() : null,
        isRecurring: false,
      },
    ];
  }

  const cleanRule = rruleString.trim().replace(/^RRULE:/i, "");
  const wallDtStart = toWallClockProxy(startDate, timezone);
  const searchStart = new Date(rangeStart.getTime() - durationMs);
  const wallRangeStart = toWallClockProxy(searchStart, timezone);
  const wallRangeEnd = toWallClockProxy(rangeEnd, timezone);

  let ruleInstance: RRule;
  try {
    const parsed = rrulestr(cleanRule, { dtstart: wallDtStart });
    if (!(parsed instanceof RRule)) {
      return [];
    }
    ruleInstance = parsed;
  } catch {
    return [];
  }

  const exceptionTimestamps = (exceptions ?? []).map((iso) =>
    new Date(iso).getTime()
  );

  const wallOccurrences = ruleInstance.between(
    wallRangeStart,
    wallRangeEnd,
    true
  );

  const results: ExpandedOccurrence[] = [];
  for (const wallOcc of wallOccurrences) {
    if (results.length >= maxOccurrences) break;
    const occUtc = wallProxyToUtc(wallOcc, timezone);

    const isExcluded = exceptionTimestamps.some(
      (exMs) => Math.abs(exMs - occUtc.getTime()) < 60_000
    );
    if (isExcluded) continue;

    if (
      occUtc.getTime() + durationMs < rangeStart.getTime() ||
      occUtc.getTime() > rangeEnd.getTime()
    ) {
      continue;
    }

    results.push({
      occurrenceStartUtc: occUtc.toISOString(),
      occurrenceEndUtc: endAtUtc
        ? new Date(occUtc.getTime() + durationMs).toISOString()
        : null,
      isRecurring: true,
    });
  }

  return results;
}

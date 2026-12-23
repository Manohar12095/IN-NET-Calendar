import { createEvents, type DateArray, type EventAttributes } from "ics";
import { fromZonedTime } from "date-fns-tz";
import { validateRRule } from "@/lib/engines/recurrence";
import type { EventRow } from "@/types/database";

export interface ParsedIcsEventInput {
  title: string;
  description: string | null;
  location: string | null;
  start_at: string;
  end_at: string;
  all_day: boolean;
  rrule: string | null;
  rrule_exceptions: string[] | null;
  timezone: string;
}

function isoToUtcDateArray(iso: string): DateArray {
  const d = new Date(iso);
  return [
    d.getUTCFullYear(),
    d.getUTCMonth() + 1,
    d.getUTCDate(),
    d.getUTCHours(),
    d.getUTCMinutes(),
  ];
}

export function buildIcsFromEvents(
  events: EventRow[],
  calName = "IN NET Calendar"
): string {
  const attrs: EventAttributes[] = events
    .filter((ev) => !ev.deleted_at)
    .map((ev) => {
      const base: EventAttributes = {
        uid: `${ev.id}@innetcalendar.app`,
        title: ev.title,
        description: ev.description ?? undefined,
        location: ev.location ?? undefined,
        start: isoToUtcDateArray(ev.start_at),
        end: isoToUtcDateArray(
          ev.end_at ??
            new Date(new Date(ev.start_at).getTime() + 3600_000).toISOString()
        ),
        startInputType: "utc",
        startOutputType: "utc",
        endInputType: "utc",
        endOutputType: "utc",
        recurrenceRule: ev.rrule
          ? ev.rrule.replace(/^RRULE:/i, "")
          : undefined,
        exclusionDates: ev.rrule_exceptions?.length
          ? ev.rrule_exceptions.map(isoToUtcDateArray)
          : undefined,
      };
      return base;
    });

  if (attrs.length === 0) {
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      `X-WR-CALNAME:${calName}`,
      "PRODID:IN NET Calendar//IN NET CREATIONS//EN",
      "END:VCALENDAR",
      "",
    ].join("\r\n");
  }

  const { error, value } = createEvents(attrs, {
    calName,
    productId: "IN NET Calendar//IN NET CREATIONS//EN",
  });

  if (error || !value) {
    throw new Error(error?.message ?? "Failed to generate ICS calendar");
  }
  return value;
}

function parseIcsParams(rawKey: string): Record<string, string> {
  const params: Record<string, string> = {};
  const parts = rawKey.split(";").slice(1);
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const name = part.slice(0, eq).trim().toUpperCase();
    const value = part
      .slice(eq + 1)
      .trim()
      .replace(/^"(.*)"$/, "$1");
    params[name] = value;
  }
  return params;
}

function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

function resolveIsoInTimeZone(
  y: string,
  m: string,
  d: string,
  hh: string,
  mm: string,
  ss: string,
  timeZone: string
): string {
  const naive = `${y}-${m}-${d}T${hh}:${mm}:${ss}`;
  try {
    return fromZonedTime(naive, timeZone).toISOString();
  } catch {
    // Unknown/invalid TZID: fall back to treating the wall time as UTC.
    return `${y}-${m}-${d}T${hh}:${mm}:${ss}.000Z`;
  }
}

function parseIcsDateValue(
  rawValue: string,
  params: Record<string, string>,
  defaultTimeZone: string
): {
  iso: string;
  allDay: boolean;
  timeZone: string;
} | null {
  const v = rawValue.trim();
  const valueType = params.VALUE?.toUpperCase();
  // All-day format YYYYMMDD (VALUE=DATE or bare date)
  const dateOnly = /^(\d{4})(\d{2})(\d{2})$/.exec(v);
  if (dateOnly && (valueType === "DATE" || valueType === undefined)) {
    const [, y = "", m = "", d = ""] = dateOnly;
    const requested = defaultTimeZone || "UTC";
    const timeZone = isValidTimeZone(requested) ? requested : "UTC";
    return {
      iso: resolveIsoInTimeZone(y, m, d, "00", "00", "00", timeZone),
      allDay: true,
      timeZone,
    };
  }
  // DateTime YYYYMMDDTHHMMSS(Z)? or YYYYMMDDTHHMM
  const dateTime =
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z?)$/i.exec(v);
  if (dateTime) {
    const [, y = "", m = "", d = "", hh = "", mm = "", ssRaw, z] = dateTime;
    const ss = ssRaw ?? "00";
    if (z) {
      return {
        iso: `${y}-${m}-${d}T${hh}:${mm}:${ss}.000Z`,
        allDay: false,
        timeZone: "UTC",
      };
    }
    const requested = params.TZID || defaultTimeZone || "UTC";
    const timeZone = isValidTimeZone(requested) ? requested : "UTC";
    return {
      iso: resolveIsoInTimeZone(y, m, d, hh, mm, ss, timeZone),
      allDay: false,
      timeZone,
    };
  }
  return null;
}

function unescapeIcsText(val: string): string {
  return val
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

export function parseIcsTextToEvents(
  icsText: string,
  defaultTimeZone = "UTC"
): ParsedIcsEventInput[] {
  // Unfold RFC 5545 folded lines
  const unfolded = icsText
    .replace(/\r\n[ \t]/g, "")
    .replace(/\n[ \t]/g, "");
  const lines = unfolded.split(/\r?\n/);

  const parsed: ParsedIcsEventInput[] = [];
  let inEvent = false;
  let current: Partial<ParsedIcsEventInput> = {};

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "BEGIN:VEVENT") {
      inEvent = true;
      current = {
        all_day: false,
        description: null,
        location: null,
        rrule: null,
        rrule_exceptions: null,
      };
      continue;
    }
    if (trimmed === "END:VEVENT") {
      if (inEvent && current.title && current.start_at) {
        const startMs = new Date(current.start_at).getTime();
        let endAt = current.end_at;
        if (!endAt) {
          endAt = new Date(
            startMs + (current.all_day ? 24 * 3600_000 : 3600_000)
          ).toISOString();
        }
        parsed.push({
          title: current.title.slice(0, 300),
          description: current.description ?? null,
          location: current.location ?? null,
          start_at: current.start_at,
          end_at: endAt,
          all_day: Boolean(current.all_day),
          rrule: current.rrule ?? null,
          rrule_exceptions: current.rrule_exceptions ?? null,
          timezone: current.timezone ?? "UTC",
        });
      }
      inEvent = false;
      current = {};
      continue;
    }
    if (!inEvent) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx <= 0) continue;
    const rawKey = line.slice(0, colonIdx);
    const key = (rawKey.split(";")[0] ?? rawKey).toUpperCase();
    const params = parseIcsParams(rawKey);
    const value = line.slice(colonIdx + 1).trim();

    if (key === "SUMMARY") {
      current.title = unescapeIcsText(value);
    } else if (key === "DESCRIPTION") {
      current.description = unescapeIcsText(value);
    } else if (key === "LOCATION") {
      current.location = unescapeIcsText(value);
    } else if (key === "DTSTART") {
      const dt = parseIcsDateValue(value, params, defaultTimeZone);
      if (dt) {
        current.start_at = dt.iso;
        current.all_day = dt.allDay;
        current.timezone = dt.timeZone;
      }
    } else if (key === "DTEND") {
      const dt = parseIcsDateValue(value, params, defaultTimeZone);
      if (dt) {
        current.end_at = dt.iso;
      }
    } else if (key === "RRULE" && value) {
      const candidate = value.replace(/^RRULE:/i, "").trim();
      // Only keep recurrence rules that pass validation (frequency/count/length
      // guards) so an imported calendar cannot trigger unbounded expansion.
      if (validateRRule(candidate).valid) {
        current.rrule = candidate;
      }
    } else if (key === "EXDATE" && value) {
      const exceptions: string[] = [];
      for (const part of value.split(",")) {
        const dt = parseIcsDateValue(part.trim(), params, defaultTimeZone);
        if (dt) exceptions.push(dt.iso);
      }
      if (exceptions.length > 0) {
        current.rrule_exceptions = [
          ...(current.rrule_exceptions ?? []),
          ...exceptions,
        ];
      }
    }
  }

  return parsed;
}

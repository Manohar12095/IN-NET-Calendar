import { createEvents, type DateArray, type EventAttributes } from "ics";
import type { EventRow } from "@/types/database";

export interface ParsedIcsEventInput {
  title: string;
  description: string | null;
  location: string | null;
  start_at: string;
  end_at: string;
  all_day: boolean;
  rrule: string | null;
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

function parseIcsDateValue(rawValue: string): {
  iso: string;
  allDay: boolean;
} | null {
  const v = rawValue.trim();
  // All-day format YYYYMMDD
  const dateOnly = /^(\d{4})(\d{2})(\d{2})$/.exec(v);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    return {
      iso: `${y}-${m}-${d}T00:00:00.000Z`,
      allDay: true,
    };
  }
  // DateTime YYYYMMDDTHHMMSS(Z)?
  const dateTime = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/i.exec(v);
  if (dateTime) {
    const [, y, m, d, hh, mm, ss] = dateTime;
    return {
      iso: `${y}-${m}-${d}T${hh}:${mm}:${ss}.000Z`,
      allDay: false,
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

export function parseIcsTextToEvents(icsText: string): ParsedIcsEventInput[] {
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
      current = { all_day: false, description: null, location: null, rrule: null };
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
        });
      }
      inEvent = false;
      current = {};
      continue;
    }
    if (!inEvent) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx <= 0) continue;
    const rawKey = line.slice(0, colonIdx).toUpperCase();
    const key = rawKey.split(";")[0] ?? rawKey;
    const value = line.slice(colonIdx + 1).trim();

    if (key === "SUMMARY") {
      current.title = unescapeIcsText(value);
    } else if (key === "DESCRIPTION") {
      current.description = unescapeIcsText(value);
    } else if (key === "LOCATION") {
      current.location = unescapeIcsText(value);
    } else if (key === "DTSTART") {
      const dt = parseIcsDateValue(value);
      if (dt) {
        current.start_at = dt.iso;
        current.all_day = dt.allDay;
      }
    } else if (key === "DTEND") {
      const dt = parseIcsDateValue(value);
      if (dt) {
        current.end_at = dt.iso;
      }
    } else if (key === "RRULE" && value) {
      current.rrule = value.replace(/^RRULE:/i, "");
    }
  }

  return parsed;
}

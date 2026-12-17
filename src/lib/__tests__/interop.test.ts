import { describe, expect, it } from "vitest";
import { parseIcsTextToEvents } from "@/lib/interop/ics-helpers";

function wrapVevent(body: string): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Test//EN",
    "BEGIN:VEVENT",
    body,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

describe("ICS import parsing", () => {
  it("honors TZID on DTSTART and DTEND", () => {
    const events = parseIcsTextToEvents(
      wrapVevent(
        [
          "SUMMARY:ICS TZID Event",
          "DTSTART;TZID=Asia/Calcutta:20261222T090000",
          "DTEND;TZID=Asia/Calcutta:20261222T103000",
        ].join("\r\n")
      )
    );
    expect(events).toHaveLength(1);
    expect(events[0]!.start_at).toBe("2026-12-22T03:30:00.000Z");
    expect(events[0]!.end_at).toBe("2026-12-22T05:00:00.000Z");
    expect(events[0]!.all_day).toBe(false);
    expect(events[0]!.timezone).toBe("Asia/Calcutta");
  });

  it("keeps UTC timestamps unchanged", () => {
    const events = parseIcsTextToEvents(
      wrapVevent(
        [
          "SUMMARY:UTC Event",
          "DTSTART:20261222T090000Z",
          "DTEND:20261222T100000Z",
        ].join("\r\n")
      )
    );
    expect(events[0]!.start_at).toBe("2026-12-22T09:00:00.000Z");
    expect(events[0]!.timezone).toBe("UTC");
  });

  it("interprets floating times in the default user timezone", () => {
    const events = parseIcsTextToEvents(
      wrapVevent(
        [
          "SUMMARY:Floating Event",
          "DTSTART:20261222T090000",
          "DTEND:20261222T100000",
        ].join("\r\n")
      ),
      "Asia/Calcutta"
    );
    expect(events[0]!.start_at).toBe("2026-12-22T03:30:00.000Z");
    expect(events[0]!.end_at).toBe("2026-12-22T04:30:00.000Z");
    expect(events[0]!.timezone).toBe("Asia/Calcutta");
  });

  it("falls back to UTC for unknown TZID values", () => {
    const events = parseIcsTextToEvents(
      wrapVevent(
        [
          "SUMMARY:Bad TZ Event",
          "DTSTART;TZID=Not/AZone:20261222T090000",
          "DTEND;TZID=Not/AZone:20261222T100000",
        ].join("\r\n")
      )
    );
    expect(events[0]!.start_at).toBe("2026-12-22T09:00:00.000Z");
    expect(events[0]!.timezone).toBe("UTC");
  });

  it("parses VALUE=DATE all-day events", () => {
    const events = parseIcsTextToEvents(
      wrapVevent(
        [
          "SUMMARY:All Day",
          "DTSTART;VALUE=DATE:20261224",
          "DTEND;VALUE=DATE:20261225",
        ].join("\r\n")
      )
    );
    expect(events[0]!.all_day).toBe(true);
    expect(events[0]!.start_at).toBe("2026-12-24T00:00:00.000Z");
    expect(events[0]!.end_at).toBe("2026-12-25T00:00:00.000Z");
    expect(events[0]!.timezone).toBe("UTC");
  });

  it("anchors all-day events to local midnight in the default timezone", () => {
    const events = parseIcsTextToEvents(
      wrapVevent(
        [
          "SUMMARY:Local All Day",
          "DTSTART;VALUE=DATE:20261224",
          "DTEND;VALUE=DATE:20261225",
        ].join("\r\n")
      ),
      "Asia/Calcutta"
    );
    expect(events[0]!.all_day).toBe(true);
    expect(events[0]!.start_at).toBe("2026-12-23T18:30:00.000Z");
    expect(events[0]!.timezone).toBe("Asia/Calcutta");
  });
});

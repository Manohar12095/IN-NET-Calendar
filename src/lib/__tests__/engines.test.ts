import { describe, expect, it } from "vitest";
import { findFreeSlots } from "@/lib/engines/free-slots";
import { parseQuickAddLocally } from "@/lib/engines/nlp-parser";
import { expandRRuleInRange, validateRRule } from "@/lib/engines/recurrence";
import { computeDynamicUrgency } from "@/lib/engines/urgency";

describe("Phase 4 — Dynamic Urgency Engine", () => {
  it("never overrides urgency_is_manual when locked by the user", () => {
    const res = computeDynamicUrgency({
      dueAt: "2020-01-01T00:00:00Z",
      now: new Date("2026-12-14T10:00:00Z"),
      importance: true,
      carriedCount: 5,
      status: "todo",
      currentUrgency: "low",
      urgencyIsManual: true,
    });
    expect(res.urgency).toBe("low");
    expect(res.factors).toContain("Manual override");
  });

  it("escalates urgency from time remaining, overdue, importance, and carried count", () => {
    const now = new Date("2026-12-14T10:00:00Z");

    expect(
      computeDynamicUrgency({
        dueAt: "2026-12-14T13:00:00Z", // 3h remaining <= 6h threshold
        now,
        importance: false,
        carriedCount: 0,
        status: "todo",
        currentUrgency: "low",
        urgencyIsManual: false,
      }).urgency
    ).toBe("emergency");

    // 48h remaining -> medium base, bumped to high because importance=true
    const imp = computeDynamicUrgency({
      dueAt: "2026-12-16T10:00:00Z",
      now,
      importance: true,
      carriedCount: 0,
      status: "todo",
      currentUrgency: "low",
      urgencyIsManual: false,
    });
    expect(imp.urgency).toBe("high");
    expect(imp.reason).toContain("Flagged important");

    // Overdue + carried 2x -> emergency
    const overdue = computeDynamicUrgency({
      dueAt: "2026-12-14T02:00:00Z",
      now,
      importance: false,
      carriedCount: 2,
      status: "todo",
      currentUrgency: "medium",
      urgencyIsManual: false,
    });
    expect(overdue.urgency).toBe("emergency");
    expect(overdue.reason).toContain("Carried 2×");
  });
});

describe("Phase 4 — Recurrence Engine (DST-Safe & Bounded)", () => {
  it("preserves local 7:00 PM across a US DST spring-forward boundary", () => {
    // US Eastern DST starts Sunday March 8, 2026:
    // Mon March 2, 2026 7:00 PM EST = 2026-03-03T00:00:00.000Z (UTC-5)
    // Mon March 9, 2026 7:00 PM EDT = 2026-03-09T23:00:00.000Z (UTC-4)
    const occurrences = expandRRuleInRange({
      startAtUtc: "2026-03-03T00:00:00.000Z",
      endAtUtc: "2026-03-03T01:00:00.000Z",
      rruleString: "FREQ=WEEKLY;BYDAY=MO",
      timezone: "America/New_York",
      rangeStartUtc: "2026-03-01T00:00:00.000Z",
      rangeEndUtc: "2026-03-17T23:59:59.000Z",
    });

    expect(occurrences).toHaveLength(3);
    expect(occurrences[0]!.occurrenceStartUtc).toBe("2026-03-03T00:00:00.000Z");
    expect(occurrences[1]!.occurrenceStartUtc).toBe("2026-03-09T23:00:00.000Z");
    expect(occurrences[2]!.occurrenceStartUtc).toBe("2026-03-16T23:00:00.000Z");
  });

  it("filters out per-occurrence exceptions and validates RRULE strings", () => {
    const occs = expandRRuleInRange({
      startAtUtc: "2026-03-03T00:00:00.000Z",
      rruleString: "FREQ=WEEKLY;BYDAY=MO",
      timezone: "America/New_York",
      rangeStartUtc: "2026-03-01T00:00:00.000Z",
      rangeEndUtc: "2026-03-17T23:59:59.000Z",
      exceptions: ["2026-03-09T23:00:00.000Z"],
    });

    expect(occs).toHaveLength(2);
    expect(validateRRule("FREQ=WEEKLY;BYDAY=MO").valid).toBe(true);
    expect(validateRRule("NOT_A_RULE").valid).toBe(false);
  });
});

describe("Phase 6 — Local NLP Quick-Add Parser", () => {
  it("parses 'math assignment friday 5pm !emergency #college' accurately without LLM", () => {
    const refNow = new Date("2026-12-14T10:00:00.000Z"); // Monday Dec 14, 2026
    const parsed = parseQuickAddLocally(
      "math assignment friday 5pm !emergency #college",
      "Asia/Kolkata",
      refNow
    );

    expect(parsed.title.toLowerCase()).toBe("math assignment");
    expect(parsed.urgency).toBe("emergency");
    expect(parsed.urgencyIsManual).toBe(true);
    expect(parsed.categoryName).toBe("college");
    expect(parsed.dueTimeSet).toBe(true);
    expect(parsed.dueAt).not.toBeNull();
    // Friday Dec 18, 2026 17:00 IST (+05:30) = 11:30 UTC
    expect(parsed.dueAt).toBe("2026-12-18T11:30:00.000Z");
    expect(parsed.needsLlmFallback).toBe(false);
  });

  it("parses @time and recurrence phrases locally", () => {
    const parsed = parseQuickAddLocally(
      "Standup meeting every weekday @9:30am !high #work",
      "UTC",
      new Date("2026-12-14T08:00:00Z")
    );
    expect(parsed.rrule).toBe("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR");
    expect(parsed.urgency).toBe("high");
    expect(parsed.categoryName).toBe("work");
    expect(parsed.dueTimeSet).toBe(true);
  });
});

describe("Phase 3/7 — Free-Slot Finder", () => {
  it("finds open windows inside workday hours excluding busy events", () => {
    const slots = findFreeSlots({
      busyIntervals: [
        {
          startUtc: "2026-12-14T09:00:00.000Z",
          endUtc: "2026-12-14T11:00:00.000Z",
        },
        {
          startUtc: "2026-12-14T13:00:00.000Z",
          endUtc: "2026-12-14T22:00:00.000Z",
        },
      ],
      rangeStartUtc: "2026-12-14T08:00:00.000Z",
      rangeEndUtc: "2026-12-14T22:00:00.000Z",
      timezone: "UTC",
      durationMinutes: 60,
    });

    expect(slots).toHaveLength(2);
    expect(slots[0]).toEqual({
      startUtc: "2026-12-14T08:00:00.000Z",
      endUtc: "2026-12-14T09:00:00.000Z",
      durationMinutes: 60,
    });
    expect(slots[1]).toEqual({
      startUtc: "2026-12-14T11:00:00.000Z",
      endUtc: "2026-12-14T13:00:00.000Z",
      durationMinutes: 120,
    });
  });
});

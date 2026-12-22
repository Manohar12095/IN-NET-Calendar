import { describe, expect, it } from "vitest";
import {
  INDIA_STATES_AND_UTS,
  SEED_COUNTRIES,
  TAMIL_NADU_DISTRICTS,
} from "@/lib/global-calendar/geography-seed";
import { createEventSchema, updateEventSchema } from "@/lib/schemas/event";
import {
  computeAnnualInstancesForRule,
  computeOrthodoxEaster,
  computeWesternEaster,
  inferCalendarSystem,
} from "@/lib/global-calendar/date-systems";
import { parseAllEncyclopedias } from "@/lib/global-calendar/encyclopedia-parser";

describe("Movable Calendar Systems Engine", () => {
  it("computes Western and Orthodox Easter dates accurately", () => {
    expect(computeWesternEaster(2026)).toBe("2026-04-05");
    expect(computeOrthodoxEaster(2026)).toBe("2026-04-12");
    const goodFriday = computeAnnualInstancesForRule({
      canonicalName: "Good Friday",
      dateRule: "Christian computus",
      calendarSystem: "christian",
      years: [2026],
    });
    expect(goodFriday[0]?.local_start_date).toBe("2026-04-03");
  });

  it("computes Hijri, Hebrew, Chinese, and Hindu/Tamil dates", () => {
    const eid = computeAnnualInstancesForRule({
      canonicalName: "Eid al-Fitr",
      dateRule: "1 Shawwal",
      calendarSystem: "hijri",
      years: [2026],
    });
    expect(eid.length).toBeGreaterThanOrEqual(1);
    expect(eid[0]?.sunset_start).toBe(true);
    expect(eid[0]?.confirmation_status).toBe("provisional");

    const rosh = computeAnnualInstancesForRule({
      canonicalName: "Rosh Hashanah",
      dateRule: "1 Tishrei",
      calendarSystem: "hebrew",
      years: [2026],
    });
    expect(rosh[0]?.local_start_date).toMatch(/^2026-09-/);

    const cny = computeAnnualInstancesForRule({
      canonicalName: "Chinese New Year",
      dateRule: "Lunar",
      calendarSystem: "chinese_lunisolar",
      years: [2026],
    });
    expect(cny[0]?.local_start_date).toMatch(/^2026-02-/);

    const pongal = computeAnnualInstancesForRule({
      canonicalName: "Pongal",
      dateRule: "1 Thai",
      calendarSystem: "tamil",
      years: [2026],
    });
    expect(pongal[0]?.local_start_date).toBe("2026-01-15");
    expect(pongal[0]?.confirmation_status).toBe("confirmed");
  });

  it("infers calendar systems properly", () => {
    expect(inferCalendarSystem("Ramadan", "1 Ramadan")).toBe("hijri");
    expect(inferCalendarSystem("Thaipusam", "Thai full moon")).toBe("tamil");
    expect(inferCalendarSystem("Vesak", "Full moon")).toBe("buddhist");
  });
});

describe("Encyclopedia V1 + V2 + V3 Parser & Deduplication", () => {
  it("parses all 3 uploaded encyclopedia files and applies Koovagam Kallakurichi correction", () => {
    const summary = parseAllEncyclopedias();
    expect(summary.countsByVolume.V1).toBeGreaterThan(100);
    expect(summary.countsByVolume.V2).toBeGreaterThan(100);
    expect(summary.countsByVolume.V3).toBeGreaterThan(20);
    expect(summary.records.length).toBeGreaterThan(300);

    const koovagamRecords = summary.records.filter((r) =>
      r.canonical_name.toLowerCase().includes("koovagam")
    );
    expect(koovagamRecords.length).toBeGreaterThanOrEqual(1);
    for (const kr of koovagamRecords) {
      expect(kr.country_code).toBe("IN");
      expect(kr.state_or_province).toBe("Tamil Nadu");
      expect(kr.district_or_county).toBe("Kallakurichi");
      expect(kr.locality).toBe("Koovagam");
      expect(kr.district_or_county).not.toBe("Villupuram");
    }

    const wrongVillupuram = summary.records.filter(
      (r) =>
        r.canonical_name.toLowerCase().includes("koovagam") &&
        (r.district_or_county ?? "").toLowerCase().includes("villupuram")
    );
    expect(wrongVillupuram.length).toBe(0);
  });
});

describe("Global Geography & Calendar Parity Schemas", () => {
  it("seeds India states/UTs and all 38 Tamil Nadu districts including Kallakurichi", () => {
    expect(SEED_COUNTRIES.some((c) => c.code === "IN" && c.name === "India")).toBe(true);
    expect(INDIA_STATES_AND_UTS).toHaveLength(36);
    expect(TAMIL_NADU_DISTRICTS).toHaveLength(38);
    expect(TAMIL_NADU_DISTRICTS.some((d) => d.name === "Kallakurichi")).toBe(true);
    expect(TAMIL_NADU_DISTRICTS.some((d) => d.name === "Madurai")).toBe(true);
  });

  it("supports Outlook/Google availability, visibility, meeting links, and future recurrence splits", () => {
    const created = createEventSchema.safeParse({
      title: "Architecture Sync",
      start_at: "2026-12-23T09:00:00Z",
      end_at: "2026-12-23T10:00:00Z",
      calendar_id: "11111111-1111-4111-8111-111111111111",
      availability: "busy",
      visibility: "private",
      meeting_link: "https://meet.example.com/innet-sync",
    });
    expect(created.success).toBe(true);

    const updated = updateEventSchema.safeParse({
      title: "Architecture Sync (Updated)",
      edit_scope: "future",
      occurrence_start_at: "2026-12-30T09:00:00Z",
    });
    expect(updated.success).toBe(true);
  });
});

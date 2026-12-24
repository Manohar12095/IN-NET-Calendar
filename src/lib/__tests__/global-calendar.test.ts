import { describe, expect, it } from "vitest";
import {
  INDIA_STATES_AND_UTS,
  SEED_COUNTRIES,
  TAMIL_NADU_DISTRICTS,
  resolveCountryCode,
} from "@/lib/global-calendar/geography-seed";
import { parseVolume4Geography } from "@/lib/global-calendar/volume4-geography";
import { createEventSchema, updateEventSchema } from "@/lib/schemas/event";
import {
  computeAnnualInstancesForRule,
  computeOrthodoxEaster,
  computeWesternEaster,
  inferCalendarSystem,
} from "@/lib/global-calendar/date-systems";
import { parseAllEncyclopedias } from "@/lib/global-calendar/encyclopedia-parser";

const parsedEncyclopedia = parseAllEncyclopedias();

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
    expect(inferCalendarSystem("Easter holidays", "Easter Monday")).toBe("christian");
    expect(inferCalendarSystem("Prophet Muhammad’s Birthday", "12 Rabi al-Awwal")).toBe("hijri");
    expect(inferCalendarSystem("Loy Krathong", "full moon of 12th lunar month")).toBe("buddhist");
    expect(inferCalendarSystem("Sisters' Meal Festival", "lunar")).toBe("chinese_lunisolar");
  });

  it("resolves additional movable, lunisolar and calendar-specific rules", () => {
    const loy = computeAnnualInstancesForRule({
      canonicalName: "Loy Krathong",
      dateRule: "full moon of 12th lunar month",
      calendarSystem: "buddhist",
      years: [2026],
    });
    expect(loy).toHaveLength(1);
    expect(loy[0]?.local_start_date).toBe("2026-11-01");
    expect(loy[0]?.calculation_method).toBe("thai_lunar_window");

    const sanyuesan = computeAnnualInstancesForRule({
      canonicalName: "Sanyuesan",
      dateRule: "Third day of the third lunar month",
      calendarSystem: "chinese_lunisolar",
      years: [2026],
    });
    expect(sanyuesan[0]?.local_start_date).toBe("2026-04-19");

    const lim = computeAnnualInstancesForRule({
      canonicalName: "Lim Festival",
      dateRule: "13th day of first lunar month",
      calendarSystem: "chinese_lunisolar",
      years: [2026],
    });
    expect(lim[0]?.local_start_date).toBe("2026-03-01");

    const hungKings = computeAnnualInstancesForRule({
      canonicalName: "Hung Kings’ Commemoration Day",
      dateRule: "10th day of third lunar month",
      calendarSystem: "chinese_lunisolar",
      years: [2026],
    });
    expect(hungKings[0]?.local_start_date).toBe("2026-04-26");

    const prophet = computeAnnualInstancesForRule({
      canonicalName: "Prophet Muhammad’s Birthday",
      dateRule: "12 Rabi al-Awwal",
      calendarSystem: "hijri",
      years: [2026],
    });
    expect(prophet[0]?.local_start_date).toBe("2026-08-25");

    const urs = computeAnnualInstancesForRule({
      canonicalName: "Urs of Lal Shahbaz Qalandar",
      dateRule: "18th day of the Islamic month of Safar, Gregorian date changes",
      calendarSystem: "hijri",
      years: [2026],
    });
    expect(urs[0]?.local_start_date).toBe("2026-08-01");

    const christmas = computeAnnualInstancesForRule({
      canonicalName: "Christmas and New Year celebrations",
      dateRule: "Christmas",
      calendarSystem: "gregorian",
      years: [2026],
    });
    expect(christmas[0]?.local_start_date).toBe("2026-12-25");

    const masi = computeAnnualInstancesForRule({
      canonicalName: "Masi Mahotsavam and church feasts",
      dateRule: "Masi",
      calendarSystem: "tamil",
      years: [2026],
    });
    expect(masi[0]?.local_start_date).toBe("2026-02-15");
    expect(masi[0]?.local_end_date).toBe("2026-03-14");
    expect(masi[0]?.calculation_method).toBe("tamil_month_window");

    const ogoh = computeAnnualInstancesForRule({
      canonicalName: "Ogoh-ogoh parades in many Balinese villages",
      dateRule: "Day before Nyepi",
      calendarSystem: "balinese",
      years: [2026],
    });
    expect(ogoh[0]?.local_start_date).toBe("2026-03-18");

    const melasti = computeAnnualInstancesForRule({
      canonicalName: "Melasti purification ceremonies",
      dateRule: "Prior to Nyepi",
      calendarSystem: "balinese",
      years: [2026],
    });
    expect(melasti[0]?.local_start_date).toBe("2026-03-16");

    const galungan = computeAnnualInstancesForRule({
      canonicalName: "Bali Galungan and Kuningan",
      dateRule: "Pawukon",
      calendarSystem: "balinese",
      years: [2026],
    });
    expect(galungan.some((i) => i.local_start_date === "2026-06-17")).toBe(true);

    const victoriaDay = computeAnnualInstancesForRule({
      canonicalName: "Victoria Day",
      dateRule: "Monday preceding 25 May",
      calendarSystem: "gregorian",
      years: [2026],
    });
    expect(victoriaDay[0]?.local_start_date).toBe("2026-05-18");

    const purim = computeAnnualInstancesForRule({
      canonicalName: "Purim",
      dateRule: "14 Adar",
      calendarSystem: "hebrew",
      years: [2027],
    });
    expect(purim[0]?.local_start_date).toBe("2027-03-23");

    const midsummer = computeAnnualInstancesForRule({
      canonicalName: "Midsummer celebrations",
      dateRule: "Midsummer",
      calendarSystem: "gregorian",
      years: [2026],
    });
    expect(midsummer[0]?.local_start_date).toBe("2026-06-19");
    expect(midsummer[0]?.local_end_date).toBe("2026-06-25");
  });
});

describe("Encyclopedia V1 + V2 + V3 + V4 Parser & Deduplication", () => {
  it("parses all 4 uploaded encyclopedia files and applies Koovagam Kallakurichi correction", () => {
    const summary = parsedEncyclopedia;
    expect(summary.countsByVolume.V1).toBeGreaterThan(1400);
    expect(summary.countsByVolume.V2).toBeGreaterThan(1000);
    expect(summary.countsByVolume.V3).toBeGreaterThan(180);
    expect(summary.countsByVolume.V4).toBeGreaterThan(170);
    expect(summary.records.length).toBeGreaterThan(2700);

    const koovagamFestival = summary.records.find(
      (r) => r.event_key === "in-tn-kkl-koovagam-koothandavar-festival"
    );
    expect(koovagamFestival).toBeDefined();
    expect(koovagamFestival?.canonical_name).toBe("Koovagam Koothandavar Festival");
    expect(koovagamFestival?.country_code).toBe("IN");
    expect(koovagamFestival?.state_or_province).toBe("Tamil Nadu");
    expect(koovagamFestival?.district_or_county).toBe("Kallakurichi");
    expect(koovagamFestival?.locality).toBe("Koovagam");
    expect(koovagamFestival?.date_rule).toMatch(/April.*May/i);
    expect(koovagamFestival?.instances).toHaveLength(6);
    expect(
      koovagamFestival?.instances.every(
        (i) => i.local_start_date.endsWith("-04-01") && i.local_end_date.endsWith("-05-31")
      )
    ).toBe(true);

    const koovagamRecords = summary.records.filter((r) =>
      r.canonical_name.toLowerCase().includes("koovagam")
    );
    expect(koovagamRecords).toHaveLength(1);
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
    expect(
      summary.records.some(
        (r) =>
          r.event_key.includes("villupuram") &&
          r.canonical_name.toLowerCase().includes("koovagam")
      )
    ).toBe(false);
  });

  it("imports the 24 notified Tamil Nadu 2026 government holidays from G.O. 708/2026", () => {
    const tnE1 = parsedEncyclopedia.records.filter((r) => r.source_section === "E1");
    expect(tnE1).toHaveLength(24);
    for (const record of tnE1) {
      expect(record.country_code).toBe("IN");
      expect(record.state_or_province).toBe("Tamil Nadu");
      const instance2026 = record.instances.find((i) => i.calendar_year === 2026);
      expect(instance2026).toBeDefined();
      expect(instance2026?.confirmation_status).toBe("confirmed");
      expect(instance2026?.calculation_method).toBe("tn_go_708_2026");
    }

    const deepavali = tnE1.find((r) => r.event_key === "in-tn-deepavali");
    expect(deepavali?.instances.find((i) => i.calendar_year === 2026)?.local_start_date).toBe(
      "2026-11-08"
    );

    const mayDay = tnE1.find((r) => r.event_key === "in-tn-may-day");
    expect(mayDay?.instances.find((i) => i.calendar_year === 2026)?.local_start_date).toBe(
      "2026-05-01"
    );

    const bankClosing = tnE1.find(
      (r) => r.event_key === "in-tn-annual-closing-of-accounts-banks-only"
    );
    expect(bankClosing?.canonical_name).toBe("Annual Closing of Accounts (Banks Only)");
    expect(bankClosing?.official_status).toBe("RESTRICTED_BANK_ONLY");
    expect(bankClosing?.holiday_scope).toBe("restricted");
    expect(bankClosing?.event_type).toBe("BANK_HOLIDAY");
    expect(bankClosing?.instances.find((i) => i.calendar_year === 2026)?.local_start_date).toBe(
      "2026-04-01"
    );

    const ayutha = tnE1.find((r) => r.event_key === "in-tn-ayutha-pooja");
    const vijaya = tnE1.find((r) => r.event_key === "in-tn-vijaya-dasami");
    expect(ayutha?.instances.find((i) => i.calendar_year === 2026)?.local_start_date).toBe(
      "2026-10-19"
    );
    expect(vijaya?.instances.find((i) => i.calendar_year === 2026)?.local_start_date).toBe(
      "2026-10-20"
    );
  });

  it("produces clean, referentially valid records with no invalid dates", () => {
    const records = parsedEncyclopedia.records;
    const countryCodes = new Set(SEED_COUNTRIES.map((c) => c.code));
    const validCategories = new Set([
      "international_observance",
      "awareness_day",
      "national_holiday",
      "state_holiday",
      "district_festival",
      "city_event",
      "religious_festival",
      "cultural_festival",
      "sports_event",
      "arts_trade",
      "seasonal_astronomy",
    ]);
    const eventKeys = new Set<string>();

    for (const record of records) {
      expect(eventKeys.has(record.event_key)).toBe(false);
      eventKeys.add(record.event_key);
      expect(record.canonical_name.trim().length).toBeGreaterThan(1);
      expect(record.canonical_name.length).toBeLessThanOrEqual(120);
      expect(record.date_rule.trim().length).toBeGreaterThan(0);
      if (record.country_code) {
        expect(countryCodes.has(record.country_code)).toBe(true);
      }
      expect(validCategories.has(record.category_slug)).toBe(true);
      for (const instance of record.instances) {
        expect(instance.local_start_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(instance.local_end_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(instance.local_start_date <= instance.local_end_date).toBe(true);
        expect(instance.calendar_year).toBeGreaterThanOrEqual(2025);
        expect(instance.calendar_year).toBeLessThanOrEqual(2030);
      }
    }

    const zeroInstances = records.filter((r) => r.instances.length === 0);
    expect(zeroInstances.length / records.length).toBeLessThan(0.08);

    const junkNames = new Set([
      "tribal feasts",
      "government holidays",
      "temple festivals",
      "kite",
      "seafood, sardine and summer music festivals",
    ]);
    for (const record of records) {
      expect(junkNames.has(record.canonical_name.toLowerCase())).toBe(false);
      expect(record.canonical_name).not.toMatch(
        /^(?:note|source|see|consult|check|determine|avoid|record|do not)\b/i
      );
      expect(record.canonical_name).not.toMatch(
        /\b(?:should be|must be|not a general|is in|not an event|weather-dependent)\b/i
      );
      expect(record.canonical_name).not.toMatch(/already (?:included|mentioned) in Version/i);
    }

    const loyKrathongV1C = records.find(
      (r) => r.canonical_name === "Loy Krathong" && r.source_section === "C"
    );
    expect(loyKrathongV1C?.instances).toHaveLength(6);

    const iseJingu = records.find((r) => r.canonical_name === "Ise Jingu Shikinen Sengu");
    expect(iseJingu?.date_rule).toBe("Every 20 years");
    expect(iseJingu?.instances).toHaveLength(0);

    expect(records.find((r) => r.canonical_name === "SUMMER OLYMPIC GAMES")?.instances).toHaveLength(0);
    expect(records.find((r) => r.canonical_name === "BAUMA")?.instances).toHaveLength(0);
    expect(records.find((r) => r.canonical_name === "MIGRATORY BIRD ARRIVAL")?.instances).toHaveLength(0);
  });

  it("resolves geography spot checks across countries, US states, Japan, Korea, Malaysia and Tamil Nadu", () => {
    const records = parsedEncyclopedia.records;
    expect(
      records.find((r) => r.canonical_name === "Austria — National Day")?.country_code
    ).toBe("AT");
    expect(
      records.find((r) => r.canonical_name === "Belgium — National Day")?.country_code
    ).toBe("BE");

    const california = records.find((r) => r.canonical_name === "California State Fair in Sacramento");
    expect(california?.country_code).toBe("US");
    expect(california?.state_or_province).toBe("California");

    const seoul = records.find((r) => r.canonical_name === "Seoul Lantern Festival");
    expect(seoul?.country_code).toBe("KR");
    expect(seoul?.state_or_province).toBe("Seoul");

    const selangor = records.find((r) => r.canonical_name === "Selangor International Business Summit and state fairs");
    expect(selangor?.country_code).toBe("MY");
    expect(selangor?.state_or_province).toBe("Selangor");

    const masi = records.find(
      (r) => r.canonical_name === "Masi Mahotsavam and church feasts" && r.source_section === "D3"
    );
    expect(masi?.country_code).toBe("IN");
    expect(masi?.state_or_province).toBe("Puducherry");

    const mamallapuram = records.find(
      (r) => r.canonical_name === "Mamallapuram Indian Dance Festival"
    );
    expect(mamallapuram?.country_code).toBe("IN");
    expect(mamallapuram?.state_or_province).toBe("Tamil Nadu");
    expect(mamallapuram?.district_or_county).toBe("Chengalpattu");

    const places = records.filter((r) => r.country_code === "JP" && r.source_volume === "V3");
    expect(places.length).toBeGreaterThan(0);
    for (const record of places) {
      expect(record.country_code).toBe("JP");
    }
  });

  it("resolves expanded country aliases and territories", () => {
    expect(resolveCountryCode("Austria")).toBe("AT");
    expect(resolveCountryCode("Belgium")).toBe("BE");
    expect(resolveCountryCode("Cook Islands")).toBe("CK");
    expect(resolveCountryCode("Kosovo")).toBe("XK");
    expect(resolveCountryCode("Côte d'Ivoire")).toBe("CI");
    expect(resolveCountryCode("Türkiye")).toBe("TR");
    expect(resolveCountryCode("United States")).toBe("US");
    expect(resolveCountryCode("Tamil Nadu")).toBeNull();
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

describe("Volume IV Encyclopedia Events & ISO Section W Geography", () => {
  it("parses all 249 ISO 3166-1 countries and 5,046 ISO 3166-2 subdivisions without creating Section W events", () => {
    const geo = parseVolume4Geography();
    expect(geo.countries).toHaveLength(249);
    expect(geo.subdivisions).toHaveLength(5046);
    expect(SEED_COUNTRIES.length).toBeGreaterThanOrEqual(250);
    const seedCodes = new Set(SEED_COUNTRIES.map((c) => c.code));
    for (const isoCountry of geo.countries) {
      expect(seedCodes.has(isoCountry.code)).toBe(true);
    }

    const records = parsedEncyclopedia.records;
    expect(records.some((r) => ["W", "X", "Y", "Z"].includes(r.source_section))).toBe(false);
    expect(records.some((r) => r.canonical_name === "Badakhshān")).toBe(false);
    expect(resolveCountryCode("Korea, Republic of")).toBe("KR");
    expect(resolveCountryCode("Bolivia, Plurinational State of")).toBe("BO");
  });

  it("ingests Volume IV Sections T, U1-U6 and V with Panama Herrera correction & confirmed 2026/2027 editions", () => {
    const records = parsedEncyclopedia.records;

    // Section T: UN/UNESCO December observances
    expect(
      records.find((r) => r.canonical_name === "World Turkic Language Family Day")?.instances.some(
        (i) => i.local_start_date === "2026-12-15"
      )
    ).toBe(true);
    expect(
      records.find((r) => r.canonical_name === "International Anti-Cybercrime Day")?.instances.some(
        (i) => i.local_start_date === "2026-12-24"
      )
    ).toBe(true);
    expect(
      records.filter((r) => r.canonical_name.toLowerCase() === "international day of banks")
    ).toHaveLength(1);

    // Section U1 / V: Vodun Days confirmed 2027 edition & Dak'Art parent + 2026 historical child
    const vodun = records.find((r) => r.canonical_name === "Vodun Days");
    expect(vodun?.country_code).toBe("BJ");
    const vodun2027 = vodun?.instances.find((i) => i.calendar_year === 2027);
    expect(vodun2027?.local_start_date).toBe("2027-01-02");
    expect(vodun2027?.local_end_date).toBe("2027-01-09");
    expect(vodun2027?.confirmation_status).toBe("confirmed");

    const dakartParent = records.find(
      (r) => r.canonical_name === "Dakar Biennale" && r.source_section === "U1"
    );
    expect(dakartParent?.country_code).toBe("SN");
    expect(dakartParent?.instances).toHaveLength(0);

    const dakart2026 = records.find((r) => r.event_key === "sen-dak-dakart-2026");
    expect(dakart2026?.country_code).toBe("SN");
    expect(dakart2026?.instances).toHaveLength(1);
    expect(dakart2026?.instances[0]?.local_start_date).toBe("2026-11-19");
    expect(dakart2026?.instances[0]?.local_end_date).toBe("2026-12-19");
    expect(dakart2026?.instances[0]?.confirmation_status).toBe("confirmed");

    // Section U2: Taiwan 2027 confirmed listings
    const twLantern = records.find((r) => r.canonical_name === "2027 Taiwan Lantern Festival");
    expect(twLantern?.country_code).toBe("TW");
    expect(twLantern?.state_or_province).toBe("Miaoli County");
    expect(twLantern?.instances).toHaveLength(1);
    expect(twLantern?.instances[0]?.local_start_date).toBe("2027-02-20");
    expect(twLantern?.instances[0]?.local_end_date).toBe("2027-03-07");

    const yanshui = records.find((r) => r.event_key === "tw-yanshui-beehive-fireworks-festival-in-tainan");
    const yanshui2027 = yanshui?.instances.find((i) => i.calendar_year === 2027);
    expect(yanshui2027?.local_start_date).toBe("2027-02-19");
    expect(yanshui2027?.local_end_date).toBe("2027-02-20");
    expect(yanshui2027?.confirmation_status).toBe("confirmed");

    // Section U3: Panama Herrera Province canonical assignment (deduplicated)
    const manitoMatches = records.filter((r) =>
      r.canonical_name.toLowerCase().includes("manito ocue")
    );
    expect(manitoMatches).toHaveLength(1);
    expect(manitoMatches[0]?.country_code).toBe("PA");
    expect(manitoMatches[0]?.state_or_province).toBe("Herrera");
    expect(manitoMatches[0]?.district_or_county).toBe("Ocú");

    // Section U4: Tawang added & Pushkar enriched with Ajmer district
    const tawang = records.find((r) => r.canonical_name === "Tawang Festival");
    expect(tawang?.country_code).toBe("IN");
    expect(tawang?.state_or_province).toBe("Arunachal Pradesh");
    expect(tawang?.district_or_county).toBe("Tawang");

    const pushkar = records.find((r) => r.event_key === "in-rj-pushkar-fair");
    expect(pushkar?.district_or_county).toBe("Ajmer");

    // Section U3: Holy Week spans Palm Sunday through Easter Sunday (Western computus)
    const holyWeek = records.find((r) => r.event_key === "gt-holy-week");
    const holyWeek2026 = holyWeek?.instances.find((i) => i.calendar_year === 2026);
    expect(holyWeek2026?.local_start_date).toBe("2026-03-29");
    expect(holyWeek2026?.local_end_date).toBe("2026-04-05");
    const holyWeek2027 = holyWeek?.instances.find((i) => i.calendar_year === 2027);
    expect(holyWeek2027?.local_start_date).toBe("2027-03-21");
    expect(holyWeek2027?.local_end_date).toBe("2027-03-28");
    expect(holyWeek?.state_or_province).toBe("Sacatepéquez Department");
    expect(
      records.find(
        (r) =>
          r.event_key ===
          "hn-feria-isidra-and-carnaval-internacional-de-la-amistad"
      )?.state_or_province
    ).toBe("Atlántida Department");
    expect(
      records.find(
        (r) => r.event_key === "hn-our-lady-of-suyapa-pilgrimage-and-feast"
      )?.state_or_province
    ).toBe("Francisco Morazán Department");

    // Section U5: Youth Olympic Games keeps empty instances (organizer-controlled)
    const youthOlympic = records.find((r) => r.canonical_name === "Youth Olympic Games");
    expect(youthOlympic?.instances).toHaveLength(0);

    // Section U5: proper-noun "Karlovy Vary" title/key and unscheduled "documenta, Kassel"
    const karlovy = records.find(
      (r) => r.event_key === "global-karlovy-vary-international-film-festival"
    );
    expect(karlovy?.canonical_name).toBe("Karlovy Vary International Film Festival");
    const karlovy2026 = karlovy?.instances.find((i) => i.calendar_year === 2026);
    expect(karlovy2026?.local_start_date).toBe("2026-06-01");
    expect(karlovy2026?.local_end_date).toBe("2026-07-31");
    expect(karlovy2026?.confirmation_status).toBe("traditional-window");
    expect(records.some((r) => r.event_key === "global-karlovy")).toBe(false);

    const documenta = records.find((r) => r.event_key === "global-documenta-kassel");
    expect(documenta?.canonical_name).toBe("Documenta, Kassel");
    expect(documenta?.instances).toHaveLength(0);

    // Section U6: Sunset-start 2027 cross-check instances
    const ridvan = records.find(
      (r) => r.canonical_name === "Festival of Ridván" && r.source_section === "U6"
    );
    expect(ridvan?.instances[0]?.calendar_year).toBe(2027);
    expect(ridvan?.instances[0]?.sunset_start).toBe(true);
    expect(ridvan?.instances[0]?.confirmation_status).toBe("provisional");
  });
});

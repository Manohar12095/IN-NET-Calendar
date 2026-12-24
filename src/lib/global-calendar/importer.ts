import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { invalidatePortalConfigCache } from "@/lib/admin/portal-config";
import {
  parseAllEncyclopedias,
  type ParsedEncyclopediaRecord,
} from "@/lib/global-calendar/encyclopedia-parser";
import { ensureBaseGeographySeeded } from "@/lib/global-calendar/geography-seed";
import { parseVolume4Geography } from "@/lib/global-calendar/volume4-geography";
import type { Json } from "@/types/database";

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

const PAGE_SIZE = 1000;
const EVENT_CHUNK_SIZE = 100;
const INSTANCE_CHUNK_SIZE = 400;
const ITEM_CHUNK_SIZE = 400;
const DELETE_CHUNK_SIZE = 150;

const CALENDAR_SLUGS = [
  "global-un-observances",
  "global-national-days",
  "india-national-states",
  "tamil-nadu-38-districts",
] as const;

type CalendarSlug = (typeof CALENDAR_SLUGS)[number];

interface ExistingEventRow {
  id: string;
  event_key: string;
  is_published: boolean;
  event_visibility: "published" | "hidden" | "draft" | "discontinued";
  time_zone: string | null;
  global_calendar_id: string | null;
}

interface ExistingInstanceRow {
  id: string;
  event_id: string;
  calendar_year: number;
  local_start_date: string;
  is_exception_override: boolean;
  publication_status: "published" | "hidden" | "draft" | "cancelled";
}

function assertDbOk(
  error: { message: string } | null | undefined,
  context: string
): void {
  if (error) {
    throw new Error(`${context}: ${error.message}`);
  }
}

function calendarSlugForRecord(record: ParsedEncyclopediaRecord): CalendarSlug {
  if (record.country_code === "IN") {
    if ((record.state_or_province ?? "").trim().toLowerCase() === "tamil nadu") {
      return "tamil-nadu-38-districts";
    }
    return "india-national-states";
  }
  if (!record.country_code) {
    return "global-un-observances";
  }
  return "global-national-days";
}

function recordImportAction(
  record: ParsedEncyclopediaRecord,
  existingKeys: Set<string>
): "new" | "update" | "manual_review" {
  if (record.instances.length === 0 && !existingKeys.has(record.event_key)) {
    return "manual_review";
  }
  return existingKeys.has(record.event_key) ? "update" : "new";
}

async function fetchExistingEvents(
  admin: AdminClient
): Promise<Map<string, ExistingEventRow>> {
  const map = new Map<string, ExistingEventRow>();
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await admin
      .from("calendar_events")
      .select("id,event_key,is_published,event_visibility,time_zone,global_calendar_id")
      .order("event_key", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    assertDbOk(error, "Failed to load existing calendar events");
    const rows = data ?? [];
    for (const row of rows) {
      map.set(row.event_key, row as ExistingEventRow);
    }
    if (rows.length < PAGE_SIZE) break;
  }
  return map;
}

async function fetchCalendarIds(
  admin: AdminClient
): Promise<Record<CalendarSlug, string>> {
  const { data, error } = await admin
    .from("global_calendars")
    .select("id,slug")
    .in("slug", [...CALENDAR_SLUGS]);
  assertDbOk(error, "Failed to load global calendars");

  const found = new Map((data ?? []).map((row) => [row.slug, row.id]));
  const missing = CALENDAR_SLUGS.filter((slug) => !found.get(slug));
  if (missing.length > 0) {
    throw new Error(
      `Base global calendars are missing after seeding: ${missing.join(", ")}`
    );
  }

  return Object.fromEntries(
    CALENDAR_SLUGS.map((slug) => [slug, found.get(slug)!])
  ) as Record<CalendarSlug, string>;
}

async function fetchExistingInstances(
  admin: AdminClient,
  importedEventIds: Set<string>
): Promise<Map<string, ExistingInstanceRow>> {
  const map = new Map<string, ExistingInstanceRow>();
  const idList = [...importedEventIds];
  for (let offset = 0; offset < idList.length; offset += DELETE_CHUNK_SIZE) {
    const idChunk = idList.slice(offset, offset + DELETE_CHUNK_SIZE);
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await admin
        .from("calendar_event_instances")
        .select(
          "id,event_id,calendar_year,local_start_date,is_exception_override,publication_status"
        )
        .in("event_id", idChunk)
        .order("id", { ascending: true })
        .range(from, from + PAGE_SIZE - 1);
      assertDbOk(error, "Failed to load existing calendar event instances");
      const rows = data ?? [];
      for (const row of rows) {
        const instance = row as ExistingInstanceRow;
        map.set(
          `${instance.event_id}|${instance.calendar_year}|${instance.local_start_date}`,
          instance
        );
      }
      if (rows.length < PAGE_SIZE) break;
    }
  }
  return map;
}

function summarize(
  parsed: ReturnType<typeof parseAllEncyclopedias>,
  existing: Map<string, ExistingEventRow>
) {
  let totalNew = 0;
  let totalUpdated = 0;
  let totalManualReview = 0;
  for (const record of parsed.records) {
    if (existing.has(record.event_key)) totalUpdated += 1;
    else totalNew += 1;
    if (record.instances.length === 0) totalManualReview += 1;
  }
  return {
    totalDetected: parsed.records.length,
    totalNew,
    totalUpdated,
    duplicatesSkipped: parsed.duplicatesSkipped,
    correctionsApplied: parsed.correctionsApplied.length,
    totalManualReview,
    countsByVolume: parsed.countsByVolume,
  };
}

export async function runEncyclopediaImportPreview(params: {
  adminUserId: string;
}) {
  const admin = createSupabaseAdminClient();
  const parsed = parseAllEncyclopedias();
  const existing = await fetchExistingEvents(admin);
  const existingKeys = new Set(existing.keys());
  const summary = summarize(parsed, existing);

  const { data: batch, error: batchError } = await admin
    .from("event_import_batches")
    .insert({
      source_label: "World Calendar Events Encyclopedia (V1 + V2 + V3 + V4)",
      volumes_included: ["V1", "V2", "V3", "V4"],
      status: "preview",
      total_detected: summary.totalDetected,
      total_new: summary.totalNew,
      total_updated: summary.totalUpdated,
      total_duplicates: summary.duplicatesSkipped,
      total_conflicts: summary.correctionsApplied,
      total_manual_review: summary.totalManualReview,
      summary: {
        countsByVolume: summary.countsByVolume,
        correctionsApplied: parsed.correctionsApplied,
        zeroInstanceRecords: summary.totalManualReview,
      } as unknown as Json,
      created_by_admin_id: params.adminUserId,
    })
    .select("*")
    .single();
  assertDbOk(batchError, "Failed to create import preview batch");
  if (!batch) throw new Error("Import preview batch was not returned");

  const items = parsed.records.map((r) => ({
    batch_id: batch.id,
    event_key: r.event_key,
    canonical_name: r.canonical_name,
    action: recordImportAction(r, existingKeys),
    status: "pending" as const,
    payload: {
      source_volume: r.source_volume,
      source_section: r.source_section,
      country_code: r.country_code,
      state_or_province: r.state_or_province,
      district_or_county: r.district_or_county,
      calendar_system: r.calendar_system,
      date_rule: r.date_rule,
      category_slug: r.category_slug,
      official_status: r.official_status,
      instancesCount: r.instances.length,
    } as Json,
  }));

  for (let i = 0; i < items.length; i += ITEM_CHUNK_SIZE) {
    const { error } = await admin
      .from("event_import_items")
      .insert(items.slice(i, i + ITEM_CHUNK_SIZE));
    assertDbOk(error, "Failed to insert import preview items");
  }

  return { batch, summary };
}

export async function runEncyclopediaImportCommit(params: {
  adminUserId: string;
  batchId: string;
}) {
  const admin = createSupabaseAdminClient();

  const { data: batch, error: batchLookupError } = await admin
    .from("event_import_batches")
    .select("*")
    .eq("id", params.batchId)
    .maybeSingle();
  assertDbOk(batchLookupError, "Failed to load import batch");
  if (!batch) throw new Error("Import batch not found");
  if (batch.status !== "approved") {
    throw new Error(
      `Import batch must be approved before commit (current status: ${batch.status})`
    );
  }

  const parsed = parseAllEncyclopedias();
  const existing = await fetchExistingEvents(admin);
  const existingKeys = new Set(existing.keys());
  const summary = summarize(parsed, existing);

  const { data: importingBatch, error: importingError } = await admin
    .from("event_import_batches")
    .update({
      status: "importing",
      total_detected: summary.totalDetected,
      total_new: summary.totalNew,
      total_updated: summary.totalUpdated,
      total_duplicates: summary.duplicatesSkipped,
      total_conflicts: summary.correctionsApplied,
      total_manual_review: summary.totalManualReview,
    })
    .eq("id", batch.id)
    .eq("status", "approved")
    .select("id")
    .maybeSingle();
  assertDbOk(importingError, "Failed to start import batch");
  if (!importingBatch) {
    throw new Error("Import batch is no longer in approved state");
  }

  let instancesUpserted = 0;
  let staleInstancesRemoved = 0;
  const idByKey = new Map<
    string,
    { id: string; event_key: string; time_zone: string }
  >();

  try {
    const geographySeeded = await ensureBaseGeographySeeded(
      parseVolume4Geography()
    );
    const calendarIds = await fetchCalendarIds(admin);

    for (let i = 0; i < parsed.records.length; i += EVENT_CHUNK_SIZE) {
      const chunk = parsed.records.slice(i, i + EVENT_CHUNK_SIZE);
      const eventRows = chunk.map((r) => {
        const existingRow = existing.get(r.event_key);
        return {
          event_key: r.event_key,
          global_calendar_id: calendarIds[calendarSlugForRecord(r)],
          canonical_name: r.canonical_name,
          local_name: r.local_name,
          alternate_names: r.alternate_names,
          description: r.description,
          country_code: r.country_code,
          admin1_code: r.admin1_code,
          state_or_province: r.state_or_province,
          district_or_county: r.district_or_county,
          locality: r.locality,
          time_zone: r.time_zone,
          calendar_system: r.calendar_system,
          date_rule: r.date_rule,
          category_slug: r.category_slug,
          official_status: r.official_status,
          holiday_scope: r.holiday_scope,
          event_type: r.event_type,
          source_volume: r.source_volume,
          source_url: r.source_url,
          notes: r.notes,
          raw_source_text: r.raw_source_text,
          is_published: existingRow ? existingRow.is_published : true,
          event_visibility: (existingRow
            ? existingRow.event_visibility
            : "published") as
            | "published"
            | "hidden"
            | "draft"
            | "discontinued",
          verified_by: params.adminUserId,
          verified_at: new Date().toISOString(),
        };
      });

      const { data: upsertedEvents, error: eventError } = await admin
        .from("calendar_events")
        .upsert(eventRows, { onConflict: "event_key" })
        .select("id, event_key, time_zone");
      assertDbOk(eventError, "Failed to upsert calendar events");
      if (!upsertedEvents || upsertedEvents.length !== eventRows.length) {
        throw new Error(
          `Calendar event upsert returned ${upsertedEvents?.length ?? 0} of ${eventRows.length} rows`
        );
      }
      for (const row of upsertedEvents) {
        idByKey.set(row.event_key, row);
      }
    }

    const importedEventIds = new Set([...idByKey.values()].map((row) => row.id));
    const existingInstances = await fetchExistingInstances(
      admin,
      importedEventIds
    );
    const keepInstanceKeys = new Set<string>();
    const overrideYears = new Set<string>();
    const instanceRowsByKey = new Map<
      string,
      {
        event_id: string;
        calendar_year: number;
        local_start_date: string;
        local_end_date: string;
        time_zone: string;
        publication_status: "published" | "hidden" | "draft" | "cancelled";
        confirmation_status:
          | "confirmed"
          | "provisional"
          | "traditional-window"
          | "organizer-pending"
          | "disputed";
        source_for_this_year: string;
        notes: string | null;
        last_verified_at: string;
      }
    >();

    for (const existingInstance of existingInstances.values()) {
      if (existingInstance.is_exception_override) {
        const key = `${existingInstance.event_id}|${existingInstance.calendar_year}|${existingInstance.local_start_date}`;
        // An administrator exception overrides the whole event/year pair, so
        // never regenerate or overwrite it from encyclopedia data.
        overrideYears.add(
          `${existingInstance.event_id}|${existingInstance.calendar_year}`
        );
        keepInstanceKeys.add(key);
      }
    }

    for (const r of parsed.records) {
      const dbEvent = idByKey.get(r.event_key);
      if (!dbEvent) {
        throw new Error(`Imported event missing after upsert: ${r.event_key}`);
      }
      for (const inst of r.instances) {
        if (overrideYears.has(`${dbEvent.id}|${inst.calendar_year}`)) continue;
        const key = `${dbEvent.id}|${inst.calendar_year}|${inst.local_start_date}`;
        keepInstanceKeys.add(key);
        const existingStatus = existingInstances.get(key)?.publication_status;
        const publicationStatus =
          existingStatus === "hidden" ||
          existingStatus === "draft" ||
          existingStatus === "cancelled"
            ? existingStatus
            : "published";
        instanceRowsByKey.set(key, {
          event_id: dbEvent.id,
          calendar_year: inst.calendar_year,
          local_start_date: inst.local_start_date,
          local_end_date: inst.local_end_date,
          time_zone: dbEvent.time_zone || "UTC",
          publication_status: publicationStatus,
          confirmation_status: inst.confirmation_status,
          source_for_this_year: `${r.source_volume} (${inst.calculation_method})`,
          notes: inst.notes ?? null,
          last_verified_at: new Date().toISOString(),
        });
      }
    }

    const instanceRows = [...instanceRowsByKey.values()];
    for (let i = 0; i < instanceRows.length; i += INSTANCE_CHUNK_SIZE) {
      const chunk = instanceRows.slice(i, i + INSTANCE_CHUNK_SIZE);
      const { error } = await admin
        .from("calendar_event_instances")
        .upsert(chunk, {
          onConflict: "event_id,calendar_year,local_start_date",
        });
      assertDbOk(error, "Failed to upsert calendar event instances");
      instancesUpserted += chunk.length;
    }

    const staleInstanceIds: string[] = [];
    for (const [key, existingInstance] of existingInstances) {
      if (
        !existingInstance.is_exception_override &&
        !keepInstanceKeys.has(key)
      ) {
        staleInstanceIds.push(existingInstance.id);
      }
    }
    for (let i = 0; i < staleInstanceIds.length; i += DELETE_CHUNK_SIZE) {
      const ids = staleInstanceIds.slice(i, i + DELETE_CHUNK_SIZE);
      const { error } = await admin
        .from("calendar_event_instances")
        .delete()
        .in("id", ids);
      assertDbOk(error, "Failed to remove stale calendar event instances");
      staleInstancesRemoved += ids.length;
    }

    // Targeted cleanup for legacy Koovagam rows that were grouped under Villupuram.
    const { data: staleKoovagamRows, error: staleKoovagamError } = await admin
      .from("calendar_events")
      .select("id")
      .ilike("canonical_name", "%koovagam%")
      .ilike("district_or_county", "%villupuram%")
      .is("deleted_at", null);
    assertDbOk(
      staleKoovagamError,
      "Failed to find legacy Villupuram Koovagam rows"
    );
    const staleKoovagamIds = (staleKoovagamRows ?? []).map((row) => row.id);
    if (staleKoovagamIds.length > 0) {
      const { error: retireError } = await admin
        .from("calendar_events")
        .update({
          deleted_at: new Date().toISOString(),
          is_published: false,
          event_visibility: "discontinued",
        })
        .in("id", staleKoovagamIds);
      assertDbOk(retireError, "Failed to retire legacy Villupuram Koovagam rows");
    }

    const { error: deleteItemsError } = await admin
      .from("event_import_items")
      .delete()
      .eq("batch_id", batch.id);
    assertDbOk(deleteItemsError, "Failed to refresh import batch items");

    const finalItems = parsed.records.map((r) => {
      const target = idByKey.get(r.event_key);
      return {
        batch_id: batch.id,
        event_key: r.event_key,
        canonical_name: r.canonical_name,
        action: recordImportAction(r, existingKeys),
        status: "imported" as const,
        payload: {
          source_volume: r.source_volume,
          source_section: r.source_section,
          country_code: r.country_code,
          state_or_province: r.state_or_province,
          district_or_county: r.district_or_county,
          calendar_system: r.calendar_system,
          date_rule: r.date_rule,
          category_slug: r.category_slug,
          official_status: r.official_status,
          instancesCount: r.instances.length,
        } as Json,
        target_event_id: target?.id ?? null,
      };
    });
    for (let i = 0; i < finalItems.length; i += ITEM_CHUNK_SIZE) {
      const { error } = await admin
        .from("event_import_items")
        .insert(finalItems.slice(i, i + ITEM_CHUNK_SIZE));
      assertDbOk(error, "Failed to write final import batch items");
    }

    const totalSucceeded = idByKey.size;
    const { error: completeError } = await admin
      .from("event_import_batches")
      .update({
        status: "completed",
        total_detected: summary.totalDetected,
        total_new: summary.totalNew,
        total_updated: summary.totalUpdated,
        total_duplicates: summary.duplicatesSkipped,
        total_conflicts: summary.correctionsApplied,
        total_manual_review: summary.totalManualReview,
        total_succeeded: totalSucceeded,
        total_failed: 0,
        completed_at: new Date().toISOString(),
        summary: {
          countsByVolume: summary.countsByVolume,
          correctionsApplied: parsed.correctionsApplied,
          zeroInstanceRecords: summary.totalManualReview,
          instancesUpserted,
          staleInstancesRemoved,
          legacyVillupuramKoovagamRetired: staleKoovagamIds.length,
          geographySeeded,
        } as unknown as Json,
      })
      .eq("id", batch.id);
    assertDbOk(completeError, "Failed to finalize import batch");

    const versionRes = await admin
      .from("system_settings")
      .select("global_calendar_version")
      .eq("key", "default")
      .maybeSingle();
    assertDbOk(versionRes.error, "Failed to read global calendar version");
    if (!versionRes.data) {
      throw new Error("Default system settings row is missing");
    }
    const nextVersion = (versionRes.data.global_calendar_version ?? 1) + 1;
    const bumpRes = await admin
      .from("system_settings")
      .update({ global_calendar_version: nextVersion })
      .eq("key", "default");
    assertDbOk(bumpRes.error, "Failed to bump global calendar version");
    invalidatePortalConfigCache();

    return {
      batchId: batch.id,
      summary: {
        ...summary,
        totalSucceeded,
        totalFailed: 0,
        instancesUpserted,
        staleInstancesRemoved,
        legacyVillupuramKoovagamRetired: staleKoovagamIds.length,
        geographySeeded,
        globalCalendarVersion: nextVersion,
      },
    };
  } catch (error) {
    await admin
      .from("event_import_batches")
      .update({
        status: "failed",
        total_succeeded: idByKey.size,
        completed_at: new Date().toISOString(),
        summary: {
          countsByVolume: summary.countsByVolume,
          correctionsApplied: parsed.correctionsApplied,
          error: error instanceof Error ? error.message : String(error),
        } as unknown as Json,
      })
      .eq("id", batch.id);
    throw error;
  }
}

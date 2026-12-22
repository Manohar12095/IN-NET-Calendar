import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { invalidatePortalConfigCache } from "@/lib/admin/portal-config";
import { parseAllEncyclopedias } from "@/lib/global-calendar/encyclopedia-parser";
import { ensureBaseGeographySeeded } from "@/lib/global-calendar/geography-seed";
import type { Json } from "@/types/database";

export async function runEncyclopediaImportPipeline(params: {
  mode: "preview" | "commit";
  adminUserId: string;
}) {
  const admin = createSupabaseAdminClient();
  const parsed = parseAllEncyclopedias();

  if (params.mode === "preview") {
    const { data: existingRows } = await admin
      .from("calendar_events")
      .select("event_key")
      .limit(5000);
    const existingSet = new Set((existingRows ?? []).map((r) => r.event_key));

    let totalNew = 0;
    let totalUpdated = 0;
    let totalManualReview = 0;
    for (const r of parsed.records) {
      if (existingSet.has(r.event_key)) totalUpdated += 1;
      else totalNew += 1;
      if (r.instances.length === 0) totalManualReview += 1;
    }

    const { data: batch } = await admin
      .from("event_import_batches")
      .insert({
        source_label: "World Calendar Events Encyclopedia (V1 + V2 + V3)",
        volumes_included: ["V1", "V2", "V3"],
        status: "preview",
        total_detected: parsed.records.length,
        total_new: totalNew,
        total_duplicates: parsed.duplicatesSkipped,
        total_updated: totalUpdated,
        total_conflicts: parsed.correctionsApplied.length,
        total_manual_review: totalManualReview,
        summary: {
          countsByVolume: parsed.countsByVolume,
          correctionsApplied: parsed.correctionsApplied,
        } as unknown as Json,
        created_by_admin_id: params.adminUserId,
      })
      .select("*")
      .single();

    if (batch) {
      const sampleItems = parsed.records.slice(0, 150).map((r) => ({
        batch_id: batch.id,
        event_key: r.event_key,
        canonical_name: r.canonical_name,
        action: existingSet.has(r.event_key)
          ? ("update" as const)
          : r.instances.length === 0
            ? ("manual_review" as const)
            : ("new" as const),
        status: "pending" as const,
        payload: {
          country_code: r.country_code,
          state: r.state_or_province,
          district: r.district_or_county,
          calendar_system: r.calendar_system,
          date_rule: r.date_rule,
          instancesCount: r.instances.length,
        } as Json,
      }));
      await admin.from("event_import_items").insert(sampleItems);
    }

    return {
      batch,
      summary: {
        totalDetected: parsed.records.length,
        totalNew,
        totalUpdated,
        duplicatesSkipped: parsed.duplicatesSkipped,
        correctionsApplied: parsed.correctionsApplied,
        totalManualReview,
        countsByVolume: parsed.countsByVolume,
      },
    };
  }

  // Commit mode: ensure geography + calendars seeded first
  await ensureBaseGeographySeeded();

  const { data: batch } = await admin
    .from("event_import_batches")
    .insert({
      source_label: "World Calendar Events Encyclopedia (V1 + V2 + V3)",
      volumes_included: ["V1", "V2", "V3"],
      status: "importing",
      total_detected: parsed.records.length,
      total_duplicates: parsed.duplicatesSkipped,
      total_conflicts: parsed.correctionsApplied.length,
      summary: {
        countsByVolume: parsed.countsByVolume,
        correctionsApplied: parsed.correctionsApplied,
      } as unknown as Json,
      created_by_admin_id: params.adminUserId,
    })
    .select("*")
    .single();

  let succeeded = 0;
  let failed = 0;
  let manualReview = 0;

  // Chunk upsert events (100 per batch)
  for (let i = 0; i < parsed.records.length; i += 100) {
    const chunk = parsed.records.slice(i, i + 100);
    const eventRows = chunk.map((r) => ({
      event_key: r.event_key,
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
      is_published: true,
      event_visibility: "published" as const,
      verified_by: params.adminUserId,
      verified_at: new Date().toISOString(),
    }));

    const { data: upsertedEvents, error } = await admin
      .from("calendar_events")
      .upsert(eventRows, { onConflict: "event_key" })
      .select("id, event_key, time_zone");

    if (error || !upsertedEvents) {
      failed += chunk.length;
      continue;
    }

    succeeded += upsertedEvents.length;
    const idByKey = new Map(upsertedEvents.map((e) => [e.event_key, e]));
    const instancesToUpsert: Array<{
      event_id: string;
      calendar_year: number;
      local_start_date: string;
      local_end_date: string;
      time_zone: string;
      publication_status: "published";
      confirmation_status:
        | "confirmed"
        | "provisional"
        | "traditional-window"
        | "organizer-pending";
      source_for_this_year: string;
      notes: string | null;
      last_verified_at: string;
    }> = [];

    for (const r of chunk) {
      if (r.instances.length === 0) {
        manualReview += 1;
        continue;
      }
      const dbEvent = idByKey.get(r.event_key);
      if (!dbEvent) continue;
      for (const inst of r.instances) {
        instancesToUpsert.push({
          event_id: dbEvent.id,
          calendar_year: inst.calendar_year,
          local_start_date: inst.local_start_date,
          local_end_date: inst.local_end_date,
          time_zone: dbEvent.time_zone || "UTC",
          publication_status: "published",
          confirmation_status: inst.confirmation_status,
          source_for_this_year: `${r.source_volume} (${inst.calculation_method})`,
          notes: inst.notes ?? null,
          last_verified_at: new Date().toISOString(),
        });
      }
    }

    if (instancesToUpsert.length > 0) {
      await admin
        .from("calendar_event_instances")
        .upsert(instancesToUpsert, {
          onConflict: "event_id,calendar_year,local_start_date",
        });
    }
  }

  // Remove stale Koovagam grouping from Villupuram if previously imported from older data
  await admin
    .from("calendar_events")
    .delete()
    .ilike("canonical_name", "%koovagam%")
    .ilike("district_or_county", "%villupuram%");

  if (batch) {
    await admin
      .from("event_import_batches")
      .update({
        status: failed > 0 && succeeded === 0 ? "failed" : "completed",
        total_new: succeeded,
        total_succeeded: succeeded,
        total_failed: failed,
        total_manual_review: manualReview,
        completed_at: new Date().toISOString(),
      })
      .eq("id", batch.id);
  }

  // Bump global_calendar_version so all clients/caches invalidate
  const { data: cfg } = await admin
    .from("system_settings")
    .select("global_calendar_version")
    .eq("key", "default")
    .maybeSingle();
  await admin
    .from("system_settings")
    .update({ global_calendar_version: (cfg?.global_calendar_version ?? 1) + 1 })
    .eq("key", "default");
  invalidatePortalConfigCache();

  return {
    batchId: batch?.id,
    summary: {
      totalDetected: parsed.records.length,
      totalNew: succeeded,
      totalFailed: failed,
      duplicatesSkipped: parsed.duplicatesSkipped,
      correctionsApplied: parsed.correctionsApplied,
      totalManualReview: manualReview,
      countsByVolume: parsed.countsByVolume,
    },
  };
}

import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  recordAdminAuditLog,
  requireAdminApiAccess,
} from "@/lib/admin/auth";
import {
  getPortalConfig,
  invalidatePortalConfigCache,
} from "@/lib/admin/portal-config";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";
import type { Database, Json } from "@/types/database";

async function bumpGlobalCalendarVersion(): Promise<number> {
  const admin = createSupabaseAdminClient();
  const cfg = await getPortalConfig({ bypassCache: true });
  const nextVer = (cfg.globalCalendarVersion ?? 1) + 1;
  await admin
    .from("system_settings")
    .update({ global_calendar_version: nextVer })
    .eq("key", "default");
  invalidatePortalConfigCache();
  return nextVer;
}

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "global_calendar.read",
  });
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() || "";
  const country = url.searchParams.get("country")?.trim() || "";
  const category = url.searchParams.get("category")?.trim() || "";
  const calendarSystem = url.searchParams.get("system")?.trim() || "";
  const year = Number(url.searchParams.get("year") ?? new Date().getUTCFullYear());
  const page = Math.max(Number(url.searchParams.get("page") ?? 1), 1);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 40), 1), 150);
  const from = (page - 1) * limit;

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("calendar_events")
    .select("*", { count: "exact" })
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .range(from, from + limit - 1);

  if (country) query = query.eq("country_code", country.toUpperCase());
  if (category) query = query.eq("category_slug", category);
  if (calendarSystem) query = query.eq("calendar_system", calendarSystem);
  if (q) {
    query = query.or(
      `canonical_name.ilike.%${q}%,event_key.ilike.%${q}%,state_or_province.ilike.%${q}%,district_or_county.ilike.%${q}%`
    );
  }

  const [eventsRes, calendarsRes, categoriesRes, claimsRes] = await Promise.all([
    query,
    admin.from("global_calendars").select("*").order("name", { ascending: true }),
    admin.from("event_categories_global").select("*").order("sort_order", { ascending: true }),
    admin
      .from("event_date_claims")
      .select("*")
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(40),
  ]);

  const events = eventsRes.data ?? [];
  const eventIds = events.map((e) => e.id);
  const instancesByEvent: Record<string, unknown[]> = {};
  if (eventIds.length > 0) {
    const { data: instances } = await admin
      .from("calendar_event_instances")
      .select("*")
      .in("event_id", eventIds)
      .gte("calendar_year", year - 1)
      .lte("calendar_year", year + 2)
      .order("calendar_year", { ascending: true });
    for (const inst of instances ?? []) {
      const list = instancesByEvent[inst.event_id] ?? [];
      list.push(inst);
      instancesByEvent[inst.event_id] = list;
    }
  }

  return noStoreJson({
    events: events.map((e) => ({ ...e, instances: instancesByEvent[e.id] ?? [] })),
    total: eventsRes.count ?? events.length,
    page,
    limit,
    calendars: calendarsRes.data ?? [],
    categories: categoriesRes.data ?? [],
    pendingClaims: claimsRes.data ?? [],
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "global_calendar.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 65_536);
  if (!bodyRes.ok) return bodyRes.response;
  const raw = bodyRes.data as Record<string, unknown>;
  const admin = createSupabaseAdminClient();

  if (raw?.kind === "global_calendar") {
    const calSchema = z
      .object({
        kind: z.literal("global_calendar"),
        slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-_]+$/),
        name: z.string().trim().min(2).max(160),
        description: z.string().trim().max(500).nullable().optional(),
        calendar_type: z
          .enum([
            "global",
            "country",
            "state",
            "district",
            "city",
            "religious",
            "cultural",
            "observance",
            "sports",
            "custom",
          ])
          .optional()
          .default("global"),
        default_calendar_system: z.string().trim().optional().default("gregorian"),
        country_code: z.string().trim().max(8).nullable().optional(),
      })
      .strict();
    const parsed = calSchema.safeParse(raw);
    if (!parsed.success) return noStoreJson({ error: "Invalid global calendar" }, { status: 400 });
    const rawInsert: Record<string, unknown> = { ...parsed.data };
    delete rawInsert.kind;
    const insertRow = rawInsert as Omit<typeof parsed.data, "kind">;
    const { data, error } = await admin
      .from("global_calendars")
      .insert(insertRow)
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    await bumpGlobalCalendarVersion();
    return noStoreJson({ calendar: data }, { status: 201 });
  }

  const eventSchema = z
    .object({
      canonical_name: z.string().trim().min(2).max(240),
      local_name: z.string().trim().max(240).nullable().optional(),
      description: z.string().trim().max(4000).nullable().optional(),
      global_calendar_id: z.string().uuid().nullable().optional(),
      country_code: z.string().trim().max(8).nullable().optional(),
      admin1_code: z.string().trim().max(32).nullable().optional(),
      state_or_province: z.string().trim().max(120).nullable().optional(),
      district_or_county: z.string().trim().max(120).nullable().optional(),
      locality: z.string().trim().max(120).nullable().optional(),
      time_zone: z.string().trim().max(64).optional().default("UTC"),
      calendar_system: z.string().trim().max(64).optional().default("gregorian"),
      date_rule: z.string().trim().min(1).max(300),
      recurrence: z.string().trim().max(64).optional().default("annual"),
      event_type: z.string().trim().max(64).optional().default("OBSERVANCE"),
      category_slug: z.string().trim().max(64).nullable().optional(),
      official_status: z.string().trim().max(80).optional().default("TRADITIONAL_COMMUNITY_EVENT"),
      holiday_scope: z.string().trim().max(80).optional().default("none"),
      religious_tradition: z.string().trim().max(80).nullable().optional(),
      source_url: z.string().trim().max(400).nullable().optional(),
      sample_year_start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      sample_year_end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      confirmation_status: z
        .enum(["confirmed", "provisional", "traditional-window", "organizer-pending", "disputed"])
        .optional()
        .default("confirmed"),
    })
    .strict();

  const parsed = eventSchema.safeParse(raw);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const slugPart = input.canonical_name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  const eventKey = `${(input.country_code || "global").toLowerCase()}-${slugPart}-${Date.now().toString().slice(-4)}`;

  const { data: created, error } = await admin
    .from("calendar_events")
    .insert({
      event_key: eventKey,
      global_calendar_id: input.global_calendar_id ?? null,
      canonical_name: input.canonical_name,
      local_name: input.local_name ?? null,
      description: input.description ?? null,
      country_code: input.country_code?.toUpperCase() || null,
      admin1_code: input.admin1_code ?? null,
      state_or_province: input.state_or_province ?? null,
      district_or_county: input.district_or_county ?? null,
      locality: input.locality ?? null,
      time_zone: input.time_zone,
      calendar_system: input.calendar_system,
      date_rule: input.date_rule,
      recurrence: input.recurrence,
      event_type: input.event_type,
      category_slug: input.category_slug ?? "cultural_festival",
      official_status: input.official_status,
      holiday_scope: input.holiday_scope,
      religious_tradition: input.religious_tradition ?? null,
      source_url: input.source_url ?? null,
      verified_by: gate.admin.adminUserId,
      verified_at: new Date().toISOString(),
    })
    .select("*")
    .single();

  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  if (input.sample_year_start_date) {
    const calYear = Number(input.sample_year_start_date.slice(0, 4));
    await admin.from("calendar_event_instances").insert({
      event_id: created.id,
      calendar_year: calYear,
      local_start_date: input.sample_year_start_date,
      local_end_date: input.sample_year_end_date || input.sample_year_start_date,
      time_zone: input.time_zone,
      publication_status: "published",
      confirmation_status: input.confirmation_status,
      last_verified_at: new Date().toISOString(),
    });
  }

  await admin.from("event_change_history").insert({
    event_id: created.id,
    update_scope: "create",
    new_value: created as unknown as Json,
    reason: "Created by administrator",
    admin_user_id: gate.admin.adminUserId,
  });

  const version = await bumpGlobalCalendarVersion();
  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "global_event.create",
    module: "global_calendar",
    targetId: created.id,
    after: { canonical_name: created.canonical_name, version },
  });

  return noStoreJson({ event: created, globalCalendarVersion: version }, { status: 201 });
}

export async function PATCH(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "global_calendar.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 65_536);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.object({
    id: z.string().uuid(),
    update_scope: z
      .enum([
        "this_year",
        "future_instances",
        "entire_rule",
        "special_exception",
        "discontinue",
      ])
      .optional()
      .default("entire_rule"),
    reason: z.string().trim().min(2).max(500).optional().default("Administrative update"),
    target_year: z.number().int().min(1900).max(2200).optional(),
    local_start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    local_end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    canonical_name: z.string().trim().min(2).max(240).optional(),
    local_name: z.string().trim().max(240).nullable().optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    date_rule: z.string().trim().max(300).optional(),
    calendar_system: z.string().trim().max(64).optional(),
    category_slug: z.string().trim().max(64).nullable().optional(),
    country_code: z.string().trim().max(8).nullable().optional(),
    state_or_province: z.string().trim().max(120).nullable().optional(),
    district_or_county: z.string().trim().max(120).nullable().optional(),
    locality: z.string().trim().max(120).nullable().optional(),
    event_visibility: z.enum(["published", "hidden", "draft", "discontinued"]).optional(),
    is_published: z.boolean().optional(),
  });

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const admin = createSupabaseAdminClient();
  const { data: existing } = await admin
    .from("calendar_events")
    .select("*")
    .eq("id", input.id)
    .maybeSingle();

  if (!existing) {
    return noStoreJson({ error: "Global event not found" }, { status: 404 });
  }

  const scope = input.update_scope;

  // Instance-only override (e.g. changing New Year's Day 2027 date or special exception)
  if ((scope === "this_year" || scope === "special_exception") && input.local_start_date) {
    const yr = input.target_year ?? Number(input.local_start_date.slice(0, 4));
    const endDt = input.local_end_date ?? input.local_start_date;

    const { data: curInst } = await admin
      .from("calendar_event_instances")
      .select("*")
      .eq("event_id", existing.id)
      .eq("calendar_year", yr)
      .maybeSingle();

    if (curInst) {
      await admin
        .from("calendar_event_instances")
        .update({
          local_start_date: input.local_start_date,
          local_end_date: endDt,
          is_exception_override: true,
          confirmation_status: "confirmed",
          last_verified_at: new Date().toISOString(),
        })
        .eq("id", curInst.id);
    } else {
      await admin.from("calendar_event_instances").insert({
        event_id: existing.id,
        calendar_year: yr,
        local_start_date: input.local_start_date,
        local_end_date: endDt,
        time_zone: existing.time_zone,
        publication_status: "published",
        confirmation_status: "confirmed",
        is_exception_override: true,
        last_verified_at: new Date().toISOString(),
      });
    }

    await admin.from("event_change_history").insert({
      event_id: existing.id,
      instance_id: curInst?.id ?? null,
      update_scope: scope,
      old_value: curInst as unknown as Json,
      new_value: { yr, local_start_date: input.local_start_date, local_end_date: endDt } as Json,
      reason: input.reason,
      admin_user_id: gate.admin.adminUserId,
    });
  } else {
    const patch: Database["public"]["Tables"]["calendar_events"]["Update"] = {
      version: (existing.version ?? 1) + 1,
    };
    if (scope === "discontinue") {
      patch.event_visibility = "discontinued";
      patch.is_published = false;
    }
    if (input.canonical_name !== undefined) patch.canonical_name = input.canonical_name;
    if (input.local_name !== undefined) patch.local_name = input.local_name;
    if (input.description !== undefined) patch.description = input.description;
    if (input.date_rule !== undefined) patch.date_rule = input.date_rule;
    if (input.calendar_system !== undefined) patch.calendar_system = input.calendar_system;
    if (input.category_slug !== undefined) patch.category_slug = input.category_slug;
    if (input.country_code !== undefined) {
      patch.country_code = input.country_code ? input.country_code.toUpperCase() : null;
    }
    if (input.state_or_province !== undefined) patch.state_or_province = input.state_or_province;
    if (input.district_or_county !== undefined) patch.district_or_county = input.district_or_county;
    if (input.locality !== undefined) patch.locality = input.locality;
    if (input.event_visibility !== undefined) patch.event_visibility = input.event_visibility;
    if (input.is_published !== undefined) patch.is_published = input.is_published;

    await admin.from("calendar_events").update(patch).eq("id", existing.id);

    // If fixed MM-DD date_rule or future_instances shifted (e.g. changing New Year date globally),
    // update matching non-exception future instances consistently across all views!
    if (input.local_start_date && scope === "future_instances") {
      const mmdd = input.local_start_date.slice(5, 10);
      const fromYr = input.target_year ?? new Date().getUTCFullYear();
      const { data: futureInsts } = await admin
        .from("calendar_event_instances")
        .select("id, calendar_year")
        .eq("event_id", existing.id)
        .gte("calendar_year", fromYr);
      for (const fi of futureInsts ?? []) {
        const d = `${fi.calendar_year}-${mmdd}`;
        await admin
          .from("calendar_event_instances")
          .update({
            local_start_date: d,
            local_end_date: d,
            last_verified_at: new Date().toISOString(),
          })
          .eq("id", fi.id);
      }
    }

    await admin.from("event_change_history").insert({
      event_id: existing.id,
      update_scope: scope,
      old_value: existing as unknown as Json,
      new_value: patch as unknown as Json,
      reason: input.reason,
      admin_user_id: gate.admin.adminUserId,
    });
  }

  const version = await bumpGlobalCalendarVersion();
  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: `global_event.${scope}`,
    module: "global_calendar",
    targetId: existing.id,
    reason: input.reason,
    after: { globalCalendarVersion: version },
  });

  const { data: refreshed } = await admin
    .from("calendar_events")
    .select("*")
    .eq("id", existing.id)
    .single();

  return noStoreJson({ event: refreshed, globalCalendarVersion: version });
}

export async function DELETE(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "global_calendar.manage",
    mutation: true,
    expectJsonBody: false,
  });
  if (!gate.ok) return gate.response;

  const id = new URL(request.url).searchParams.get("id");
  if (!id || !z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Valid UUID id required" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  await admin
    .from("calendar_events")
    .update({
      deleted_at: new Date().toISOString(),
      is_published: false,
      event_visibility: "hidden",
    })
    .eq("id", id);

  const version = await bumpGlobalCalendarVersion();
  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "global_event.delete",
    module: "global_calendar",
    targetId: id,
    after: { globalCalendarVersion: version },
  });

  return noStoreJson({ deleted: true, globalCalendarVersion: version });
}

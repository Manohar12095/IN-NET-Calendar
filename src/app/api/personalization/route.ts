import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  DEFAULT_ENABLED_LAYERS,
  getUserPersonalizationBundle,
  queryPersonalizedGlobalOccurrences,
} from "@/lib/global-calendar/personalization";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";
import { requireHumanSession } from "@/lib/security/route-helper";
import type { Json } from "@/types/database";

export async function GET() {
  const gate = await requireHumanSession("personalization", 90);
  if (!gate.ok) return gate.response;

  const userId = gate.value.ctx.userId;
  const today = new Date().toISOString().slice(0, 10);
  const thirtyDaysLater = new Date(Date.now() + 30 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  const [bundle, recommendations] = await Promise.all([
    getUserPersonalizationBundle(userId),
    queryPersonalizedGlobalOccurrences({
      userId,
      startDate: today,
      endDate: thirtyDaysLater,
      limit: 16,
    }),
  ]);

  return noStoreJson({
    ...bundle,
    recommendations,
  });
}

export async function PATCH(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const gate = await requireHumanSession("personalization-write", 60);
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 32_768);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z
    .object({
      country_code: z.string().trim().max(8).nullable().optional(),
      country_name: z.string().trim().max(120).nullable().optional(),
      admin1_code: z.string().trim().max(32).nullable().optional(),
      state_name: z.string().trim().max(120).nullable().optional(),
      district_name: z.string().trim().max(120).nullable().optional(),
      city: z.string().trim().max(120).nullable().optional(),
      locality: z.string().trim().max(120).nullable().optional(),
      time_zone: z.string().trim().max(64).optional(),
      language: z.string().trim().max(12).optional(),
      location_permission_status: z
        .enum(["manual", "granted", "denied", "skipped"])
        .optional(),
      source_kind: z
        .enum(["user_selected", "device_assisted", "ip_coarse"])
        .optional(),
      enabled_layers: z.record(z.string(), z.boolean()).optional(),
      selected_theme_id: z.string().uuid().nullable().optional(),
      allow_festival_auto_theme: z.boolean().optional(),
      working_hours: z
        .object({
          start: z.string(),
          end: z.string(),
          days: z.array(z.number().int().min(0).max(6)),
        })
        .optional(),
      sound_enabled: z.boolean().optional(),
    })
    .strict();

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const userId = gate.value.ctx.userId;
  const admin = createSupabaseAdminClient();

  if (
    input.country_code !== undefined ||
    input.state_name !== undefined ||
    input.district_name !== undefined ||
    input.city !== undefined ||
    input.time_zone !== undefined ||
    input.location_permission_status !== undefined
  ) {
    await admin.from("user_location_preferences").upsert(
      {
        user_id: userId,
        country_code: input.country_code ?? null,
        country_name: input.country_name ?? null,
        admin1_code: input.admin1_code ?? null,
        state_name: input.state_name ?? null,
        district_name: input.district_name ?? null,
        city: input.city ?? null,
        locality: input.locality ?? null,
        time_zone: input.time_zone ?? "UTC",
        location_permission_status: input.location_permission_status ?? "manual",
        source_kind: input.source_kind ?? "user_selected",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );

    await admin.from("user_location_history").insert({
      user_id: userId,
      country_code: input.country_code ?? null,
      state_name: input.state_name ?? null,
      district_name: input.district_name ?? null,
      city: input.city ?? null,
      time_zone: input.time_zone ?? null,
      change_source: "user_settings",
    });

    await admin
      .from("profiles")
      .update({
        country_code: input.country_code ?? null,
        state_code: input.admin1_code ?? null,
        district_name: input.district_name ?? null,
        city_name: input.city ?? null,
        ...(input.time_zone ? { timezone: input.time_zone } : {}),
        ...(input.language ? { language: input.language } : {}),
      })
      .eq("id", userId);
  } else if (input.language) {
    await admin
      .from("profiles")
      .update({ language: input.language })
      .eq("id", userId);
  }

  if (
    input.enabled_layers !== undefined ||
    input.selected_theme_id !== undefined ||
    input.allow_festival_auto_theme !== undefined ||
    input.working_hours !== undefined ||
    input.sound_enabled !== undefined
  ) {
    const { data: curCal } = await admin
      .from("user_calendar_preferences")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    const mergedLayers = {
      ...DEFAULT_ENABLED_LAYERS,
      ...((curCal?.enabled_layers &&
      typeof curCal.enabled_layers === "object"
        ? curCal.enabled_layers
        : {}) as Record<string, boolean>),
      ...(input.enabled_layers ?? {}),
    };

    await admin.from("user_calendar_preferences").upsert(
      {
        user_id: userId,
        enabled_layers: mergedLayers as Json,
        selected_theme_id:
          input.selected_theme_id !== undefined
            ? input.selected_theme_id
            : curCal?.selected_theme_id ?? null,
        allow_festival_auto_theme:
          input.allow_festival_auto_theme !== undefined
            ? input.allow_festival_auto_theme
            : curCal?.allow_festival_auto_theme ?? true,
        working_hours: (input.working_hours ??
          curCal?.working_hours ?? {
            start: "09:00",
            end: "18:00",
            days: [1, 2, 3, 4, 5],
          }) as Json,
        sound_enabled:
          input.sound_enabled !== undefined
            ? input.sound_enabled
            : curCal?.sound_enabled ?? false,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
  }

  await admin.from("user_activity_logs").insert({
    user_id: userId,
    activity_type: "personalization.updated",
    summary: "Updated location or calendar layer preferences",
  });

  const bundle = await getUserPersonalizationBundle(userId);
  return noStoreJson(bundle);
}

export async function POST(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const gate = await requireHumanSession("personalization-action", 60);
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 16_384);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.discriminatedUnion("action", [
    z.object({
      action: z.literal("add_travel_location"),
      label: z.string().trim().min(1).max(80),
      country_code: z.string().trim().min(2).max(8).toUpperCase(),
      country_name: z.string().trim().max(120).optional(),
      state_name: z.string().trim().max(120).optional(),
      city: z.string().trim().max(120).optional(),
      time_zone: z.string().trim().max(64).default("UTC"),
      active_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      active_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    }),
    z.object({
      action: z.literal("remove_saved_location"),
      id: z.string().uuid(),
    }),
    z.object({
      action: z.literal("override_global_event"),
      global_event_id: z.string().uuid(),
      is_hidden: z.boolean().optional(),
      is_saved: z.boolean().optional(),
      personal_note: z.string().trim().max(1000).nullable().optional(),
      custom_reminder_minutes: z.number().int().min(0).max(43200).nullable().optional(),
    }),
    z.object({
      action: z.literal("record_consent"),
      consent_type: z.enum([
        "privacy_policy",
        "analytics",
        "location_device",
        "marketing_email",
        "announcements",
        "cookies_optional",
      ]),
      granted: z.boolean(),
      purpose: z.string().trim().max(240).optional(),
    }),
  ]);

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid action payload" }, { status: 400 });
  }

  const userId = gate.value.ctx.userId;
  const admin = createSupabaseAdminClient();
  const payload = parsed.data;

  if (payload.action === "add_travel_location") {
    const { data, error } = await admin
      .from("user_saved_locations")
      .insert({
        user_id: userId,
        label: payload.label,
        country_code: payload.country_code,
        country_name: payload.country_name ?? null,
        state_name: payload.state_name ?? null,
        city: payload.city ?? null,
        time_zone: payload.time_zone,
        is_primary: false,
        is_travel: true,
        active_from: payload.active_from ?? null,
        active_to: payload.active_to ?? null,
      })
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    return noStoreJson({ savedLocation: data }, { status: 201 });
  }

  if (payload.action === "remove_saved_location") {
    await admin
      .from("user_saved_locations")
      .delete()
      .eq("id", payload.id)
      .eq("user_id", userId);
    return noStoreJson({ deleted: true });
  }

  if (payload.action === "override_global_event") {
    const { data, error } = await admin
      .from("user_event_overrides")
      .upsert(
        {
          user_id: userId,
          global_event_id: payload.global_event_id,
          is_hidden: payload.is_hidden ?? false,
          is_saved: payload.is_saved ?? false,
          personal_note: payload.personal_note ?? null,
          custom_reminder_minutes: payload.custom_reminder_minutes ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,global_event_id" }
      )
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    return noStoreJson({ override: data });
  }

  await admin.from("consent_records").insert({
    user_id: userId,
    consent_type: payload.consent_type,
    granted: payload.granted,
    purpose: payload.purpose ?? "User privacy preference update",
  });
  return noStoreJson({ ok: true });
}

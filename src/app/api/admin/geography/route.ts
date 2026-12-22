import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  recordAdminAuditLog,
  requireAdminApiAccess,
} from "@/lib/admin/auth";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "geography.manage",
  });
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const countryCode = url.searchParams.get("country")?.trim().toUpperCase() || "";
  const regionId = url.searchParams.get("regionId")?.trim() || "";

  const admin = createSupabaseAdminClient();
  const [countriesRes, regionsRes, districtsRes, localitiesRes] = await Promise.all([
    admin.from("countries").select("*").order("name", { ascending: true }),
    (() => {
      let q = admin
        .from("administrative_regions")
        .select("*")
        .order("name", { ascending: true });
      if (countryCode) q = q.eq("country_code", countryCode);
      return q.limit(500);
    })(),
    (() => {
      let q = admin.from("districts").select("*").order("name", { ascending: true });
      if (countryCode) q = q.eq("country_code", countryCode);
      if (regionId) q = q.eq("region_id", regionId);
      return q.limit(500);
    })(),
    (() => {
      let q = admin.from("localities").select("*").order("name", { ascending: true });
      if (countryCode) q = q.eq("country_code", countryCode);
      return q.limit(300);
    })(),
  ]);

  return noStoreJson({
    countries: countriesRes.data ?? [],
    regions: regionsRes.data ?? [],
    districts: districtsRes.data ?? [],
    localities: localitiesRes.data ?? [],
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "geography.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 32_768);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.discriminatedUnion("entity", [
    z.object({
      entity: z.literal("country"),
      code: z.string().trim().min(2).max(8).toUpperCase(),
      name: z.string().trim().min(2).max(120),
      native_name: z.string().trim().max(120).nullable().optional(),
      default_timezone: z.string().trim().max(64).default("UTC"),
      default_calendar_system: z.string().trim().max(64).default("gregorian"),
    }),
    z.object({
      entity: z.literal("region"),
      country_code: z.string().trim().min(2).max(8).toUpperCase(),
      admin1_code: z.string().trim().min(1).max(32),
      name: z.string().trim().min(2).max(120),
      region_type: z.string().trim().default("state"),
      default_timezone: z.string().trim().max(64).nullable().optional(),
    }),
    z.object({
      entity: z.literal("district"),
      country_code: z.string().trim().min(2).max(8).toUpperCase(),
      region_id: z.string().uuid(),
      admin2_code: z.string().trim().min(1).max(32),
      name: z.string().trim().min(2).max(120),
      notes: z.string().trim().max(400).nullable().optional(),
    }),
    z.object({
      entity: z.literal("locality"),
      country_code: z.string().trim().min(2).max(8).toUpperCase(),
      region_id: z.string().uuid().nullable().optional(),
      district_id: z.string().uuid().nullable().optional(),
      name: z.string().trim().min(2).max(120),
      venue_name: z.string().trim().max(160).nullable().optional(),
      time_zone: z.string().trim().max(64).default("UTC"),
    }),
    z.object({
      entity: z.literal("reorganize_district"),
      old_district_id: z.string().uuid(),
      target_district_id: z.string().uuid(),
      notes: z.string().trim().max(500).optional(),
    }),
  ]);

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Invalid geography payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const payload = parsed.data;
  const withoutEntity = <T extends { entity: string }>(obj: T): Omit<T, "entity"> => {
    const copy = { ...obj } as Record<string, unknown>;
    delete copy.entity;
    return copy as Omit<T, "entity">;
  };

  if (payload.entity === "country") {
    const row = withoutEntity(payload);
    const { data, error } = await admin
      .from("countries")
      .upsert(row, { onConflict: "code" })
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    return noStoreJson({ country: data }, { status: 201 });
  }

  if (payload.entity === "region") {
    const row = withoutEntity(payload);
    const { data, error } = await admin
      .from("administrative_regions")
      .upsert(row, { onConflict: "country_code,admin1_code" })
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    return noStoreJson({ region: data }, { status: 201 });
  }

  if (payload.entity === "district") {
    const row = withoutEntity(payload);
    const { data, error } = await admin
      .from("districts")
      .upsert(row, { onConflict: "country_code,region_id,admin2_code" })
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    return noStoreJson({ district: data }, { status: 201 });
  }

  if (payload.entity === "locality") {
    const row = withoutEntity(payload);
    const { data, error } = await admin
      .from("localities")
      .insert(row)
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    return noStoreJson({ locality: data }, { status: 201 });
  }

  // Boundary reorganization: mark old district inactive & point to new district
  const { data: targetDist } = await admin
    .from("districts")
    .select("id, name, admin2_code")
    .eq("id", payload.target_district_id)
    .single();
  const { data: oldDist } = await admin
    .from("districts")
    .select("id, name")
    .eq("id", payload.old_district_id)
    .single();

  if (!targetDist || !oldDist) {
    return noStoreJson({ error: "District record not found" }, { status: 404 });
  }

  await admin
    .from("districts")
    .update({
      active: false,
      merged_into_id: targetDist.id,
      notes: payload.notes ?? `Reorganized into ${targetDist.name}`,
    })
    .eq("id", oldDist.id);

  await admin
    .from("calendar_events")
    .update({
      district_or_county: targetDist.name,
      admin2_code: targetDist.admin2_code,
    })
    .eq("district_or_county", oldDist.name);

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "geography.district.reorganize",
    module: "geography",
    targetId: targetDist.id,
    reason: payload.notes ?? null,
    before: { oldDistrict: oldDist.name },
    after: { targetDistrict: targetDist.name },
  });

  return noStoreJson({ ok: true, mergedInto: targetDist });
}

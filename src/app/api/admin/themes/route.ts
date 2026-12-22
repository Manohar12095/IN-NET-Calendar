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
import type { Database, Json } from "@/types/database";

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "themes.read",
  });
  if (!gate.ok) return gate.response;

  const admin = createSupabaseAdminClient();
  const [themesRes, rulesRes] = await Promise.all([
    admin
      .from("theme_definitions")
      .select("*")
      .order("is_builtin", { ascending: false })
      .order("name", { ascending: true }),
    admin
      .from("scheduled_theme_rules")
      .select("*")
      .order("priority", { ascending: false })
      .order("start_date", { ascending: true }),
  ]);

  return noStoreJson({
    themes: themesRes.data ?? [],
    schedules: rulesRes.data ?? [],
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "themes.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 65_536);
  if (!bodyRes.ok) return bodyRes.response;
  const raw = bodyRes.data as Record<string, unknown>;
  const admin = createSupabaseAdminClient();

  if (raw?.kind === "schedule") {
    const ruleSchema = z
      .object({
        kind: z.literal("schedule"),
        name: z.string().trim().min(1).max(160),
        festival_key: z.string().trim().max(120).nullable().optional(),
        theme_id: z.string().uuid(),
        start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        country_code: z.string().trim().max(8).nullable().optional(),
        admin1_code: z.string().trim().max(32).nullable().optional(),
        city: z.string().trim().max(120).nullable().optional(),
        priority: z.number().int().min(0).max(1000).optional().default(10),
        auto_activate: z.boolean().optional().default(true),
        auto_restore: z.boolean().optional().default(true),
        enabled: z.boolean().optional().default(true),
      })
      .strict();
    const parsed = ruleSchema.safeParse(raw);
    if (!parsed.success) {
      return noStoreJson({ error: "Invalid festival theme schedule" }, { status: 400 });
    }
    const rawInsert: Record<string, unknown> = { ...parsed.data };
    delete rawInsert.kind;
    const insertRow = rawInsert as Omit<typeof parsed.data, "kind">;
    const { data, error } = await admin
      .from("scheduled_theme_rules")
      .insert(insertRow)
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "theme.schedule.create",
      module: "themes",
      targetId: data.id,
      after: data,
    });
    return noStoreJson({ schedule: data }, { status: 201 });
  }

  const themeSchema = z
    .object({
      slug: z
        .string()
        .trim()
        .min(2)
        .max(80)
        .regex(/^[a-z0-9-_]+$/),
      name: z.string().trim().min(2).max(120),
      description: z.string().trim().max(400).nullable().optional(),
      mode: z.enum(["light", "dark", "system"]).optional().default("system"),
      tokens: z.record(z.string(), z.unknown()).default({}),
    })
    .strict();

  const parsed = themeSchema.safeParse(raw);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid custom theme definition" }, { status: 400 });
  }

  const { data, error } = await admin
    .from("theme_definitions")
    .insert({
      slug: parsed.data.slug,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      mode: parsed.data.mode,
      tokens: parsed.data.tokens as Json,
      is_builtin: false,
      is_active: false,
      is_default: false,
      created_by_admin_id: gate.admin.adminUserId,
    })
    .select("*")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "theme.create",
    module: "themes",
    targetId: data.id,
    after: { slug: data.slug, name: data.name },
  });

  return noStoreJson({ theme: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "themes.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 65_536);
  if (!bodyRes.ok) return bodyRes.response;
  const raw = bodyRes.data as Record<string, unknown>;
  const admin = createSupabaseAdminClient();

  if (raw?.action === "activate" && typeof raw.id === "string") {
    await admin.from("theme_definitions").update({ is_active: false }).neq("id", raw.id);
    const { data, error } = await admin
      .from("theme_definitions")
      .update({ is_active: true })
      .eq("id", raw.id)
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "theme.activate",
      module: "themes",
      targetId: data.id,
      after: { slug: data.slug },
    });
    return noStoreJson({ theme: data });
  }

  if (raw?.action === "duplicate" && typeof raw.id === "string") {
    const { data: source } = await admin
      .from("theme_definitions")
      .select("*")
      .eq("id", raw.id)
      .maybeSingle();
    if (!source) return noStoreJson({ error: "Theme not found" }, { status: 404 });
    const { data, error } = await admin
      .from("theme_definitions")
      .insert({
        slug: `${source.slug}-custom-${Date.now().toString().slice(-4)}`,
        name: `${source.name} Copy`,
        description: source.description,
        is_builtin: false,
        is_active: false,
        is_default: false,
        mode: source.mode,
        tokens: source.tokens,
        created_by_admin_id: gate.admin.adminUserId,
      })
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    return noStoreJson({ theme: data }, { status: 201 });
  }

  if (raw?.kind === "schedule" && typeof raw.id === "string") {
    const schedPatch: Database["public"]["Tables"]["scheduled_theme_rules"]["Update"] = {};
    if (typeof raw.name === "string") schedPatch.name = raw.name;
    if (typeof raw.enabled === "boolean") schedPatch.enabled = raw.enabled;
    if (typeof raw.auto_activate === "boolean") schedPatch.auto_activate = raw.auto_activate;
    if (typeof raw.auto_restore === "boolean") schedPatch.auto_restore = raw.auto_restore;
    if (typeof raw.priority === "number") schedPatch.priority = raw.priority;
    if (typeof raw.start_date === "string") schedPatch.start_date = raw.start_date;
    if (typeof raw.end_date === "string") schedPatch.end_date = raw.end_date;
    if (typeof raw.country_code === "string" || raw.country_code === null) {
      schedPatch.country_code = raw.country_code;
    }
    if (typeof raw.admin1_code === "string" || raw.admin1_code === null) {
      schedPatch.admin1_code = raw.admin1_code;
    }
    if (typeof raw.city === "string" || raw.city === null) schedPatch.city = raw.city;
    const { data, error } = await admin
      .from("scheduled_theme_rules")
      .update(schedPatch)
      .eq("id", raw.id)
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    return noStoreJson({ schedule: data });
  }

  if (typeof raw?.id !== "string") {
    return noStoreJson({ error: "Theme id is required" }, { status: 400 });
  }

  const updatePatch: Database["public"]["Tables"]["theme_definitions"]["Update"] = {};
  if (typeof raw.name === "string") updatePatch.name = raw.name.trim();
  if (typeof raw.description === "string" || raw.description === null) {
    updatePatch.description = raw.description;
  }
  if (raw.mode === "light" || raw.mode === "dark" || raw.mode === "system") {
    updatePatch.mode = raw.mode;
  }
  if (raw.tokens && typeof raw.tokens === "object") {
    updatePatch.tokens = raw.tokens as Json;
  }

  const { data, error } = await admin
    .from("theme_definitions")
    .update(updatePatch)
    .eq("id", raw.id)
    .select("*")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "theme.update",
    module: "themes",
    targetId: data.id,
  });

  return noStoreJson({ theme: data });
}

export async function DELETE(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "themes.manage",
    mutation: true,
    expectJsonBody: false,
  });
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const kind = url.searchParams.get("kind");
  if (!id || !z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Valid id required" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (kind === "schedule") {
    const { error } = await admin.from("scheduled_theme_rules").delete().eq("id", id);
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    return noStoreJson({ deleted: true });
  }

  const { data: theme } = await admin
    .from("theme_definitions")
    .select("is_builtin, is_active")
    .eq("id", id)
    .maybeSingle();

  if (!theme) return noStoreJson({ error: "Theme not found" }, { status: 404 });
  if (theme.is_builtin) {
    return noStoreJson({ error: "Built-in themes cannot be deleted" }, { status: 400 });
  }
  if (theme.is_active) {
    return noStoreJson({ error: "Deactivate theme before deleting" }, { status: 400 });
  }

  const { error } = await admin.from("theme_definitions").delete().eq("id", id);
  if (error) return noStoreJson({ error: error.message }, { status: 400 });
  return noStoreJson({ deleted: true });
}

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
import { sanitizeSearchTerm } from "@/lib/security/query";
import type { Database, Json } from "@/types/database";

const createEntrySchema = z
  .object({
    content_type: z.string().trim().min(1).max(64),
    title: z.string().trim().min(1).max(300),
    slug: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .regex(/^[a-z0-9-_]+$/, "Slug must contain lowercase letters, numbers, dashes or underscores"),
    status: z
      .enum(["draft", "review", "published", "scheduled", "archived"])
      .optional()
      .default("draft"),
    sort_order: z.number().int().optional().default(0),
    is_hidden: z.boolean().optional().default(false),
    data: z.record(z.string(), z.unknown()).optional().default({}),
    seo: z.record(z.string(), z.unknown()).optional().default({}),
    tamil_data: z.record(z.string(), z.unknown()).optional().default({}),
    translation_status: z
      .enum(["none", "draft", "reviewed", "published"])
      .optional()
      .default("none"),
    scheduled_at: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .strict();

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({ request, permission: "cms.read" });
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const contentType = url.searchParams.get("type")?.trim() || "";
  const status = url.searchParams.get("status")?.trim() || "";
  const q = sanitizeSearchTerm(url.searchParams.get("q"));
  const includeDeleted = url.searchParams.get("includeDeleted") === "true";

  const admin = createSupabaseAdminClient();
  const [registryRes, entriesQuery] = await Promise.all([
    admin.from("content_registry").select("*").order("sort_order", { ascending: true }),
    (() => {
      let query = admin
        .from("content_entries")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("updated_at", { ascending: false })
        .limit(200);
      if (!includeDeleted) query = query.is("deleted_at", null);
      if (contentType) query = query.eq("content_type", contentType);
      if (status) {
        query = query.eq(
          "status",
          status as Database["public"]["Tables"]["content_entries"]["Row"]["status"]
        );
      }
      if (q) query = query.or(`title.ilike.%${q}%,slug.ilike.%${q}%`);
      return query;
    })(),
  ]);

  if (entriesQuery.error) {
    return noStoreJson({ error: entriesQuery.error.message }, { status: 500 });
  }

  return noStoreJson({
    registry: registryRes.data ?? [],
    entries: entriesQuery.data ?? [],
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "cms.write",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 262_144);
  if (!bodyRes.ok) return bodyRes.response;

  const raw = bodyRes.data as Record<string, unknown>;
  const admin = createSupabaseAdminClient();

  if (raw?.action === "register_type") {
    const typeSchema = z
      .object({
        action: z.literal("register_type"),
        type_key: z.string().trim().min(2).max(64).regex(/^[a-z0-9_]+$/),
        label: z.string().trim().min(2).max(120),
        description: z.string().trim().max(400).optional(),
      })
      .strict();
    const parsedType = typeSchema.safeParse(raw);
    if (!parsedType.success) {
      return noStoreJson({ error: "Invalid custom content type definition" }, { status: 400 });
    }
    const { data, error } = await admin
      .from("content_registry")
      .insert({
        type_key: parsedType.data.type_key,
        label: parsedType.data.label,
        description: parsedType.data.description ?? null,
        is_system: false,
        sort_order: 100,
      })
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "cms.type.create",
      module: "cms",
      targetType: "content_registry",
      targetId: data.type_key,
      after: data,
    });
    return noStoreJson({ type: data }, { status: 201 });
  }

  const parsed = createEntrySchema.safeParse(raw);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // Safeguard: never auto-publish Tamil content if status not reviewed/published
  const tamilHasText = Object.values(parsed.data.tamil_data).some(
    (v) => typeof v === "string" && v.trim().length > 0
  );
  const safeTranslationStatus =
    tamilHasText && parsed.data.translation_status === "none"
      ? "draft"
      : parsed.data.translation_status;

  const { data, error } = await admin
    .from("content_entries")
    .insert({
      content_type: parsed.data.content_type,
      title: parsed.data.title,
      slug: parsed.data.slug,
      status: parsed.data.status,
      sort_order: parsed.data.sort_order,
      is_hidden: parsed.data.is_hidden,
      data: parsed.data.data as Json,
      seo: parsed.data.seo as Json,
      tamil_data: parsed.data.tamil_data as Json,
      translation_status: safeTranslationStatus,
      scheduled_at: parsed.data.scheduled_at ?? null,
      published_at:
        parsed.data.status === "published" ? new Date().toISOString() : null,
      author_admin_id: gate.admin.adminUserId,
    })
    .select("*")
    .single();

  if (error) {
    return noStoreJson({ error: error.message }, { status: 400 });
  }

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "cms.entry.create",
    module: "cms",
    targetType: parsed.data.content_type,
    targetId: data.id,
    after: { title: data.title, slug: data.slug, status: data.status },
  });

  return noStoreJson({ entry: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "cms.write",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 262_144);
  if (!bodyRes.ok) return bodyRes.response;
  const raw = bodyRes.data as Record<string, unknown>;
  const admin = createSupabaseAdminClient();

  if (raw?.action === "bulk_status") {
    const bulkSchema = z.object({
      action: z.literal("bulk_status"),
      ids: z.array(z.string().uuid()).min(1).max(100),
      status: z.enum(["draft", "review", "published", "scheduled", "archived"]),
    });
    const parsed = bulkSchema.safeParse(raw);
    if (!parsed.success) {
      return noStoreJson({ error: "Invalid bulk update payload" }, { status: 400 });
    }
    const { error } = await admin
      .from("content_entries")
      .update({
        status: parsed.data.status,
        published_at:
          parsed.data.status === "published" ? new Date().toISOString() : null,
      })
      .in("id", parsed.data.ids);
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "cms.entry.bulk_status",
      module: "cms",
      after: { count: parsed.data.ids.length, status: parsed.data.status },
    });
    return noStoreJson({ updated: parsed.data.ids.length });
  }

  if (raw?.action === "reorder") {
    const reorderSchema = z.object({
      action: z.literal("reorder"),
      items: z.array(z.object({ id: z.string().uuid(), sort_order: z.number().int() })).min(1),
    });
    const parsed = reorderSchema.safeParse(raw);
    if (!parsed.success) return noStoreJson({ error: "Invalid reorder payload" }, { status: 400 });
    for (const item of parsed.data.items) {
      await admin
        .from("content_entries")
        .update({ sort_order: item.sort_order })
        .eq("id", item.id);
    }
    return noStoreJson({ ok: true });
  }

  if (raw?.action === "duplicate" && typeof raw.id === "string") {
    const { data: source } = await admin
      .from("content_entries")
      .select("*")
      .eq("id", raw.id)
      .maybeSingle();
    if (!source) return noStoreJson({ error: "Entry not found" }, { status: 404 });

    const { data: copy, error } = await admin
      .from("content_entries")
      .insert({
        content_type: source.content_type,
        title: `${source.title} (Copy)`,
        slug: `${source.slug}-copy-${Date.now().toString().slice(-4)}`,
        status: "draft",
        sort_order: source.sort_order + 1,
        is_hidden: source.is_hidden,
        data: source.data,
        seo: source.seo,
        tamil_data: source.tamil_data,
        translation_status: source.translation_status === "published" ? "reviewed" : source.translation_status,
        author_admin_id: gate.admin.adminUserId,
      })
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    return noStoreJson({ entry: copy }, { status: 201 });
  }

  if (raw?.action === "restore" && typeof raw.id === "string") {
    const { data, error } = await admin
      .from("content_entries")
      .update({ deleted_at: null, status: "draft" })
      .eq("id", raw.id)
      .select("*")
      .single();
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
    return noStoreJson({ entry: data });
  }

  const updateSchema = z.object({
    id: z.string().uuid(),
    title: z.string().trim().min(1).max(300).optional(),
    slug: z.string().trim().min(1).max(160).regex(/^[a-z0-9-_]+$/).optional(),
    status: z.enum(["draft", "review", "published", "scheduled", "archived"]).optional(),
    sort_order: z.number().int().optional(),
    is_hidden: z.boolean().optional(),
    data: z.record(z.string(), z.unknown()).optional(),
    seo: z.record(z.string(), z.unknown()).optional(),
    tamil_data: z.record(z.string(), z.unknown()).optional(),
    translation_status: z.enum(["none", "draft", "reviewed", "published"]).optional(),
    scheduled_at: z.string().datetime({ offset: true }).nullable().optional(),
  });
  const parsed = updateSchema.safeParse(raw);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { id, ...fields } = parsed.data;
  const patch: Database["public"]["Tables"]["content_entries"]["Update"] = {
    title: fields.title,
    slug: fields.slug,
    status: fields.status,
    sort_order: fields.sort_order,
    is_hidden: fields.is_hidden,
    data: fields.data as Json | undefined,
    seo: fields.seo as Json | undefined,
    tamil_data: fields.tamil_data as Json | undefined,
    translation_status: fields.translation_status,
    scheduled_at: fields.scheduled_at,
  };
  if (fields.status === "published") {
    patch.published_at = new Date().toISOString();
  }

  const { data, error } = await admin
    .from("content_entries")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "cms.entry.update",
    module: "cms",
    targetType: data.content_type,
    targetId: data.id,
    after: { title: data.title, status: data.status, translation_status: data.translation_status },
  });

  return noStoreJson({ entry: data });
}

export async function DELETE(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "cms.write",
    mutation: true,
    expectJsonBody: false,
  });
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const hard = url.searchParams.get("hard") === "true";
  if (!id || !z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Valid UUID id parameter required" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (hard) {
    const { error } = await admin.from("content_entries").delete().eq("id", id);
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
  } else {
    const { error } = await admin
      .from("content_entries")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id);
    if (error) return noStoreJson({ error: error.message }, { status: 400 });
  }

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: hard ? "cms.entry.delete_permanent" : "cms.entry.trash",
    module: "cms",
    targetType: "content_entries",
    targetId: id,
  });

  return noStoreJson({ deleted: true, id });
}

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
    permission: "settings.manage",
  });
  if (!gate.ok) return gate.response;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("supported_languages")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) return noStoreJson({ error: error.message }, { status: 500 });
  return noStoreJson({ languages: data ?? [] });
}

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "settings.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 8192);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z
    .object({
      code: z.string().trim().min(2).max(12).toLowerCase(),
      name: z.string().trim().min(2).max(80),
      native_name: z.string().trim().min(1).max(80),
      enabled: z.boolean().optional().default(true),
      sort_order: z.number().int().optional().default(10),
    })
    .strict();

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid language payload" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("supported_languages")
    .insert(parsed.data)
    .select("*")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "language.create",
    module: "settings",
    targetId: data.code,
  });
  return noStoreJson({ language: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "settings.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 8192);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z
    .object({
      code: z.string().trim().min(2).max(12),
      enabled: z.boolean().optional(),
      is_default: z.boolean().optional(),
      name: z.string().trim().min(2).max(80).optional(),
      native_name: z.string().trim().min(1).max(80).optional(),
    })
    .strict();

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid language update" }, { status: 400 });
  }

  const { code, ...patch } = parsed.data;
  const admin = createSupabaseAdminClient();
  if (patch.is_default) {
    await admin.from("supported_languages").update({ is_default: false }).neq("code", code);
  }
  const { data, error } = await admin
    .from("supported_languages")
    .update(patch)
    .eq("code", code)
    .select("*")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "language.update",
    module: "settings",
    targetId: code,
    after: patch,
  });
  return noStoreJson({ language: data });
}

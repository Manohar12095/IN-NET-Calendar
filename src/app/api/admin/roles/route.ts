import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  hashAdminPasswordAppLevel,
  recordAdminAuditLog,
  requireAdminApiAccess,
} from "@/lib/admin/auth";
import {
  ADMIN_PERMISSIONS,
  ADMIN_SIDEBAR_ITEMS,
} from "@/lib/admin/permissions";
import {
  getPortalConfig,
  invalidatePortalConfigCache,
} from "@/lib/admin/portal-config";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";
import type { Database, Json } from "@/types/database";

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "admin_roles.manage",
  });
  if (!gate.ok) return gate.response;

  const admin = createSupabaseAdminClient();
  const [usersRes, rolesRes, permsRes, rolePermsRes, config] = await Promise.all([
    admin
      .from("admin_users")
      .select(
        "id, login_id, display_name, email, role, is_active, mfa_enabled, sidebar_visibility, last_login_at, failed_attempts, locked_until, created_at"
      )
      .order("created_at", { ascending: true }),
    admin.from("admin_roles").select("*").order("rank", { ascending: true }),
    admin.from("admin_permissions").select("*").order("module", { ascending: true }),
    admin.from("admin_role_permissions").select("*"),
    getPortalConfig({ bypassCache: true }),
  ]);

  return noStoreJson({
    adminUsers: usersRes.data ?? [],
    roles: rolesRes.data ?? [],
    permissions: permsRes.data ?? [],
    allPermissionKeys: ADMIN_PERMISSIONS,
    rolePermissions: rolePermsRes.data ?? [],
    sidebarItems: ADMIN_SIDEBAR_ITEMS,
    sidebarConfig: config.sidebarConfig,
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "admin_roles.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 16_384);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z
    .object({
      login_id: z.string().trim().min(3).max(80),
      password: z.string().min(8).max(200),
      display_name: z.string().trim().min(2).max(120),
      email: z.string().trim().email().nullable().optional(),
      role: z.enum(["viewer", "editor", "admin", "superadmin"]),
      is_active: z.boolean().optional().default(true),
    })
    .strict();

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const passwordHash = await hashAdminPasswordAppLevel(parsed.data.password);
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("admin_users")
    .insert({
      login_id: parsed.data.login_id,
      password_hash: passwordHash,
      display_name: parsed.data.display_name,
      email: parsed.data.email ?? null,
      role: parsed.data.role,
      is_active: parsed.data.is_active,
    })
    .select(
      "id, login_id, display_name, email, role, is_active, mfa_enabled, created_at"
    )
    .single();

  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "admin_user.create",
    module: "roles",
    targetId: data.id,
    after: { login_id: data.login_id, role: data.role },
  });

  return noStoreJson({ adminUser: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "admin_roles.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 32_768);
  if (!bodyRes.ok) return bodyRes.response;

  const raw = bodyRes.data as Record<string, unknown>;
  const admin = createSupabaseAdminClient();

  if (raw?.action === "update_role_permissions") {
    const schema = z.object({
      action: z.literal("update_role_permissions"),
      role: z.enum(["viewer", "editor", "admin"]),
      permission_keys: z.array(z.string()).max(60),
    });
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return noStoreJson({ error: "Invalid role permissions payload" }, { status: 400 });

    await admin
      .from("admin_role_permissions")
      .delete()
      .eq("role", parsed.data.role);
    if (parsed.data.permission_keys.length > 0) {
      await admin.from("admin_role_permissions").insert(
        parsed.data.permission_keys.map((key) => ({
          role: parsed.data.role,
          permission_key: key,
        }))
      );
    }

    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "admin_role.permissions.update",
      module: "roles",
      targetId: parsed.data.role,
      after: { count: parsed.data.permission_keys.length },
    });

    return noStoreJson({ ok: true });
  }

  if (raw?.action === "update_sidebar_config") {
    const schema = z.object({
      action: z.literal("update_sidebar_config"),
      hiddenItems: z.array(z.string()).default([]),
      roleOverrides: z.record(z.string(), z.array(z.string())).default({}),
    });
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return noStoreJson({ error: "Invalid sidebar config" }, { status: 400 });

    await admin
      .from("system_settings")
      .update({
        sidebar_config: {
          hiddenItems: parsed.data.hiddenItems,
          roleOverrides: parsed.data.roleOverrides,
        } as Json,
      })
      .eq("key", "default");
    invalidatePortalConfigCache();

    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "admin_sidebar.update",
      module: "roles",
      after: { hiddenItems: parsed.data.hiddenItems },
    });
    return noStoreJson({ ok: true });
  }

  const userUpdateSchema = z.object({
    id: z.string().uuid(),
    role: z.enum(["viewer", "editor", "admin", "superadmin"]).optional(),
    is_active: z.boolean().optional(),
    display_name: z.string().trim().min(2).max(120).optional(),
    new_password: z.string().min(8).max(200).optional(),
    sidebar_visibility: z.record(z.string(), z.boolean()).optional(),
  });
  const parsed = userUpdateSchema.safeParse(raw);
  if (!parsed.success) return noStoreJson({ error: "Invalid admin update payload" }, { status: 400 });

  const { id, new_password, ...fields } = parsed.data;
  const patch: Database["public"]["Tables"]["admin_users"]["Update"] = {
    role: fields.role,
    is_active: fields.is_active,
    display_name: fields.display_name,
    sidebar_visibility: fields.sidebar_visibility as Json | undefined,
  };
  if (new_password) {
    patch.password_hash = await hashAdminPasswordAppLevel(new_password);
  }

  const { data, error } = await admin
    .from("admin_users")
    .update(patch)
    .eq("id", id)
    .select("id, login_id, display_name, email, role, is_active, mfa_enabled")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "admin_user.update",
    module: "roles",
    targetId: id,
    after: { role: data.role, is_active: data.is_active },
  });

  return noStoreJson({ adminUser: data });
}

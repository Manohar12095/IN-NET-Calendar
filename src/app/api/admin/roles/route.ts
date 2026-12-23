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
  ROLE_RANK,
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

  if (ROLE_RANK[parsed.data.role] > ROLE_RANK[gate.admin.role]) {
    return noStoreJson(
      { error: "Cannot create an administrator with a higher role than your own." },
      { status: 403 }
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
      permission_keys: z.array(z.enum(ADMIN_PERMISSIONS)).max(60),
    });
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return noStoreJson({ error: "Invalid role permissions payload" }, { status: 400 });

    const nextKeys = Array.from(new Set(parsed.data.permission_keys));
    const { data: existingRows, error: existingError } = await admin
      .from("admin_role_permissions")
      .select("permission_key")
      .eq("role", parsed.data.role);
    if (existingError) {
      return noStoreJson(
        { error: "Unable to load current role permissions." },
        { status: 500 }
      );
    }

    const nextKeySet = new Set<string>(nextKeys);
    const keysToDelete = (existingRows ?? [])
      .map((r) => r.permission_key)
      .filter((k) => !nextKeySet.has(k));

    if (nextKeys.length > 0) {
      const { error: upsertError } = await admin
        .from("admin_role_permissions")
        .upsert(
          nextKeys.map((key) => ({
            role: parsed.data.role,
            permission_key: key,
          })),
          { onConflict: "role,permission_key", ignoreDuplicates: true }
        );
      if (upsertError) {
        return noStoreJson(
          { error: "Unable to save role permissions." },
          { status: 500 }
        );
      }
    }

    if (keysToDelete.length > 0) {
      const { error: deleteError } = await admin
        .from("admin_role_permissions")
        .delete()
        .eq("role", parsed.data.role)
        .in("permission_key", keysToDelete);
      if (deleteError) {
        return noStoreJson(
          { error: "Unable to remove revoked role permissions." },
          { status: 500 }
        );
      }
    }

    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "admin_role.permissions.update",
      module: "roles",
      targetId: parsed.data.role,
      after: { count: nextKeys.length, keys: nextKeys },
    });

    return noStoreJson({ ok: true });
  }

  if (raw?.action === "update_sidebar_config") {
    const schema = z.object({
      action: z.literal("update_sidebar_config"),
      hiddenItems: z.array(z.string().trim().min(1).max(80)).max(100).default([]),
      roleOverrides: z
        .record(
          z.enum(["viewer", "editor", "admin", "superadmin"]),
          z.array(z.string().trim().min(1).max(80)).max(100)
        )
        .default({ viewer: [], editor: [], admin: [], superadmin: [] }),
    });
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return noStoreJson({ error: "Invalid sidebar config" }, { status: 400 });

    const { error: sidebarError } = await admin
      .from("system_settings")
      .update({
        sidebar_config: {
          hiddenItems: parsed.data.hiddenItems,
          roleOverrides: parsed.data.roleOverrides,
        } as Json,
      })
      .eq("key", "default");
    if (sidebarError) {
      return noStoreJson(
        { error: "Unable to update sidebar configuration." },
        { status: 500 }
      );
    }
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
  const { data: target, error: targetError } = await admin
    .from("admin_users")
    .select("id, login_id, role, is_active")
    .eq("id", id)
    .maybeSingle();
  if (targetError) {
    return noStoreJson(
      { error: "Unable to load target administrator." },
      { status: 500 }
    );
  }
  if (!target) {
    return noStoreJson({ error: "Administrator not found" }, { status: 404 });
  }
  if (ROLE_RANK[target.role] > ROLE_RANK[gate.admin.role]) {
    return noStoreJson(
      { error: "Cannot modify an administrator with a higher role than your own." },
      { status: 403 }
    );
  }
  if (
    fields.role &&
    ROLE_RANK[fields.role] > ROLE_RANK[gate.admin.role]
  ) {
    return noStoreJson(
      { error: "Cannot assign a role higher than your own." },
      { status: 403 }
    );
  }

  const demotingSuperadmin =
    target.role === "superadmin" &&
    fields.role !== undefined &&
    fields.role !== "superadmin";
  const deactivating = fields.is_active === false;
  if (
    target.role === "superadmin" &&
    target.is_active &&
    (demotingSuperadmin || deactivating)
  ) {
    const { count: otherActiveSuperadmins, error: countError } = await admin
      .from("admin_users")
      .select("id", { count: "exact", head: true })
      .eq("role", "superadmin")
      .eq("is_active", true)
      .neq("id", id);
    if (countError) {
      return noStoreJson(
        { error: "Unable to verify remaining superadministrators." },
        { status: 500 }
      );
    }
    if ((otherActiveSuperadmins ?? 0) === 0) {
      return noStoreJson(
        { error: "Cannot demote or deactivate the last active superadministrator." },
        { status: 400 }
      );
    }
  }

  const patch: Database["public"]["Tables"]["admin_users"]["Update"] = {};
  if (fields.role !== undefined) patch.role = fields.role;
  if (fields.is_active !== undefined) patch.is_active = fields.is_active;
  if (fields.display_name !== undefined) patch.display_name = fields.display_name;
  if (fields.sidebar_visibility !== undefined) {
    patch.sidebar_visibility = fields.sidebar_visibility as Json;
  }
  if (new_password) {
    patch.password_hash = await hashAdminPasswordAppLevel(new_password);
    patch.failed_attempts = 0;
    patch.locked_until = null;
  }
  if (Object.keys(patch).length === 0) {
    return noStoreJson({ error: "No changes supplied" }, { status: 400 });
  }

  const { data, error } = await admin
    .from("admin_users")
    .update(patch)
    .eq("id", id)
    .select("id, login_id, display_name, email, role, is_active, mfa_enabled")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  const roleChanged = fields.role !== undefined && fields.role !== target.role;
  const shouldRevokeSessions =
    Boolean(new_password) || deactivating || roleChanged;
  if (shouldRevokeSessions) {
    const { error: revokeError } = await admin
      .from("admin_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("admin_user_id", id)
      .is("revoked_at", null);
    if (revokeError) {
      return noStoreJson(
        {
          error:
            "Administrator was updated, but session revocation failed. Revoke sessions manually.",
        },
        { status: 500 }
      );
    }
  }

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "admin_user.update",
    module: "roles",
    targetId: id,
    before: { role: target.role, is_active: target.is_active },
    after: {
      role: data.role,
      is_active: data.is_active,
      password_changed: Boolean(new_password),
      sessions_revoked: shouldRevokeSessions,
    },
  });

  return noStoreJson({ adminUser: data });
}

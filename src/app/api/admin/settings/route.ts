import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  recordAdminAuditLog,
  requireAdminApiAccess,
} from "@/lib/admin/auth";
import { hasPermission } from "@/lib/admin/permissions";
import {
  getPortalConfig,
  invalidatePortalConfigCache,
  normalizePortalSlug,
} from "@/lib/admin/portal-config";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";
import type { Database, Json } from "@/types/database";

const RESERVED_SLUGS = new Set([
  "dashboard",
  "today",
  "tasks",
  "calendar",
  "search",
  "integrations",
  "analytics",
  "trash",
  "settings",
  "onboarding",
  "login",
  "forgot-password",
  "reset-password",
  "auth",
  "api",
  "docs",
  "privacy",
  "blog",
  "faq",
  "contact",
  "p",
  "book",
  "maintenance",
]);

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "settings.manage",
  });
  if (!gate.ok) return gate.response;

  const config = await getPortalConfig({ bypassCache: true });
  return noStoreJson({ settings: config });
}

export async function PATCH(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "settings.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 131_072);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z
    .object({
      admin_portal_slug: z.string().trim().min(3).max(64).optional(),
      public_home_mode: z.enum(["cms_home", "redirect_login"]).optional(),
      maintenance_mode: z.record(z.string(), z.unknown()).optional(),
      business_details: z.record(z.string(), z.unknown()).optional(),
      branding: z.record(z.string(), z.unknown()).optional(),
      contact_details: z.record(z.string(), z.unknown()).optional(),
      social_links: z
        .array(
          z.object({
            label: z.string().trim().min(1).max(60),
            url: z.string().trim().min(1).max(300),
            visible: z.boolean().optional().default(true),
          })
        )
        .optional(),
      seo_defaults: z.record(z.string(), z.unknown()).optional(),
      privacy_cookies: z.record(z.string(), z.unknown()).optional(),
      visual_sound: z.record(z.string(), z.unknown()).optional(),
      forms_email: z.record(z.string(), z.unknown()).optional(),
      ai_config: z.record(z.string(), z.unknown()).optional(),
      security_config: z.record(z.string(), z.unknown()).optional(),
      custom_code: z
        .object({
          css: z.string().max(50_000).optional(),
          headScripts: z.string().max(50_000).optional(),
          footerScripts: z.string().max(50_000).optional(),
          analyticsScripts: z.string().max(50_000).optional(),
        })
        .optional(),
      sidebar_config: z.record(z.string(), z.unknown()).optional(),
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
  const current = await getPortalConfig({ bypassCache: true });

  if (
    input.custom_code &&
    !hasPermission(gate.admin.role, gate.admin.permissions, "custom_code.publish")
  ) {
    return noStoreJson(
      { error: "Forbidden: only Superadmin may publish custom CSS/JS scripts" },
      { status: 403 }
    );
  }

  if (input.security_config && gate.admin.role !== "superadmin") {
    return noStoreJson(
      { error: "Forbidden: only Superadmin may change security settings here" },
      { status: 403 }
    );
  }

  const patch: Database["public"]["Tables"]["system_settings"]["Update"] = {};

  if (input.admin_portal_slug !== undefined) {
    if (gate.admin.role !== "superadmin") {
      return noStoreJson(
        { error: "Only Superadmin can rename the hidden admin portal URL" },
        { status: 403 }
      );
    }
    const normalized = normalizePortalSlug(input.admin_portal_slug);
    if (RESERVED_SLUGS.has(normalized)) {
      return noStoreJson(
        { error: `Slug '${normalized}' is reserved by an application route` },
        { status: 400 }
      );
    }
    patch.admin_portal_slug = normalized;
  }

  if (input.public_home_mode) patch.public_home_mode = input.public_home_mode;
  if (input.maintenance_mode) {
    patch.maintenance_mode = {
      ...current.maintenanceMode,
      ...input.maintenance_mode,
    } as Json;
  }
  if (input.business_details) {
    patch.business_details = {
      ...current.businessDetails,
      ...input.business_details,
    } as Json;
  }
  if (input.branding) {
    patch.branding = { ...current.branding, ...input.branding } as Json;
  }
  if (input.contact_details) {
    patch.contact_details = {
      ...current.contactDetails,
      ...input.contact_details,
    } as Json;
  }
  if (input.social_links) patch.social_links = input.social_links as Json;
  if (input.seo_defaults) {
    patch.seo_defaults = { ...current.seoDefaults, ...input.seo_defaults } as Json;
  }
  if (input.privacy_cookies) {
    patch.privacy_cookies = {
      ...current.privacyCookies,
      ...input.privacy_cookies,
    } as Json;
  }
  if (input.visual_sound) {
    patch.visual_sound = { ...current.visualSound, ...input.visual_sound } as Json;
  }
  if (input.forms_email) {
    patch.forms_email = { ...current.formsEmail, ...input.forms_email } as Json;
  }
  if (input.ai_config) {
    patch.ai_config = { ...current.aiConfig, ...input.ai_config } as Json;
  }
  if (input.security_config) {
    patch.security_config = {
      ...current.securityConfig,
      ...input.security_config,
    } as Json;
  }
  if (input.custom_code) {
    patch.custom_code = { ...current.customCode, ...input.custom_code } as Json;
  }
  if (input.sidebar_config) {
    patch.sidebar_config = {
      ...current.sidebarConfig,
      ...input.sidebar_config,
    } as Json;
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("system_settings")
    .update(patch)
    .eq("key", "default");

  if (error) return noStoreJson({ error: error.message }, { status: 400 });

  invalidatePortalConfigCache();
  const updated = await getPortalConfig({ bypassCache: true });

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "settings.update",
    module: "settings",
    after: { updatedGroups: Object.keys(patch) },
  });

  return noStoreJson({ settings: updated });
}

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
import { isAiConfigured, getConfiguredAiProvider } from "@/lib/ai/provider";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";
import type { Database, Json } from "@/types/database";

type TableName = keyof Database["public"]["Tables"];

const CORE_TABLES: TableName[] = [
  "profiles",
  "settings",
  "categories",
  "events",
  "tasks",
  "reminders",
  "notifications",
  "ai_conversations",
  "ai_messages",
  "api_keys",
  "agent_accounts",
  "admin_users",
  "admin_sessions",
  "admin_activity_logs",
  "system_settings",
  "content_entries",
  "enquiries",
  "theme_definitions",
  "scheduled_theme_rules",
  "visitor_sessions",
  "countries",
  "administrative_regions",
  "districts",
  "calendar_events",
  "calendar_event_instances",
  "event_import_batches",
  "user_location_preferences",
  "user_calendar_preferences",
  "user_calendars",
  "calendar_shares",
  "event_attendees",
  "external_calendar_connections",
  "calendar_sync_jobs",
  "ai_knowledge_base",
  "ai_unanswered_questions",
  "system_backups",
];

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "system.health",
  });
  if (!gate.ok) return gate.response;

  const admin = createSupabaseAdminClient();
  const started = Date.now();
  const dbProbe = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true });
  const dbLatencyMs = Date.now() - started;

  const [config, syncJobsRes, failedSyncRes, integrationsRes, bucketsRes] =
    await Promise.all([
      getPortalConfig({ bypassCache: true }),
      admin
        .from("calendar_sync_jobs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10),
      admin
        .from("calendar_sync_jobs")
        .select("id", { count: "exact", head: true })
        .eq("status", "failed"),
      admin
        .from("external_calendar_connections")
        .select("id, provider, account_email, status, last_sync_at, last_error")
        .limit(50),
      admin.storage.listBuckets(),
    ]);

  // Parallel safe table diagnostics
  const tableDiagnostics = await Promise.all(
    CORE_TABLES.map(async (table) => {
      const res = await admin
        .from(table)
        .select("*", { count: "exact", head: true });
      return {
        table,
        exists: !res.error,
        rowCount: res.error ? null : (res.count ?? 0),
        error: res.error?.message ?? null,
      };
    })
  );

  const missingTables = tableDiagnostics.filter((t) => !t.exists);
  const aiProvider = getConfiguredAiProvider();

  const checks = {
    frontend: { status: "healthy", detail: "Next.js App Router SSR online" },
    backend: { status: "healthy", detail: "Route handlers & RBAC active" },
    database: {
      status: dbProbe.error ? "down" : dbLatencyMs > 1500 ? "degraded" : "healthy",
      detail: dbProbe.error
        ? dbProbe.error.message
        : `Connected (${dbLatencyMs} ms latency, ${tableDiagnostics.length - missingTables.length}/${tableDiagnostics.length} tables active)`,
    },
    auth: { status: "healthy", detail: "Supabase Auth + Admin RBAC active" },
    ai: {
      status: isAiConfigured() ? "healthy" : "degraded",
      detail: isAiConfigured()
        ? `Provider configured: ${aiProvider}`
        : "No AI API key configured in server env",
    },
    email: {
      status: process.env.RESEND_API_KEY?.trim() ? "healthy" : "degraded",
      detail: process.env.RESEND_API_KEY?.trim()
        ? "Resend email transport configured"
        : "RESEND_API_KEY not configured",
    },
    push: {
      status:
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
          ? "healthy"
          : "degraded",
      detail:
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
          ? "Web Push VAPID configured"
          : "VAPID keys not configured",
    },
    storage: {
      status: (bucketsRes.data ?? []).length >= 3 ? "healthy" : "degraded",
      detail: `${(bucketsRes.data ?? []).map((b) => b.name).join(", ") || "Run migration 0011"}`,
    },
    scheduledJobs: {
      status: (failedSyncRes.count ?? 0) > 0 ? "degraded" : "healthy",
      detail: `${failedSyncRes.count ?? 0} failed sync job(s)`,
    },
  };

  const overallStatus =
    checks.database.status === "down"
      ? "down"
      : Object.values(checks).some((c) => c.status === "degraded")
        ? "degraded"
        : "healthy";

  const migrationsChecklist = [
    { id: "0001–0005", label: "Core planning, API keys, MCP, pg_cron", applied: !dbProbe.error },
    {
      id: "0006",
      label: "Admin RBAC, pgcrypto trigger & system settings",
      applied: tableDiagnostics.find((t) => t.table === "admin_users")?.exists ?? false,
    },
    {
      id: "0007",
      label: "21-type CMS, Enquiries, 23 Themes & Analytics",
      applied: tableDiagnostics.find((t) => t.table === "content_entries")?.exists ?? false,
    },
    {
      id: "0008",
      label: "Geography Hierarchy & Global Event Encyclopedia DB",
      applied: tableDiagnostics.find((t) => t.table === "calendar_events")?.exists ?? false,
    },
    {
      id: "0009",
      label: "User Location Personalization & Activity Monitoring",
      applied: tableDiagnostics.find((t) => t.table === "user_location_preferences")?.exists ?? false,
    },
    {
      id: "0010",
      label: "Multi-Calendar, Sharing, RSVP, Google/Outlook Sync & AI KB",
      applied: tableDiagnostics.find((t) => t.table === "external_calendar_connections")?.exists ?? false,
    },
    {
      id: "0011",
      label: "Supabase Storage Buckets (public-media, private-attachments, system-backups)",
      applied: (bucketsRes.data ?? []).some((b) => b.id === "public-media"),
    },
  ];

  return noStoreJson({
    overallStatus,
    checks,
    globalCalendarVersion: config.globalCalendarVersion,
    tableDiagnostics,
    migrationsChecklist,
    externalConnections: integrationsRes.data ?? [],
    recentSyncJobs: syncJobsRes.data ?? [],
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    // Read-only health checks use system.health; mutations require an
    // administrator-level settings permission instead of viewer access.
    permission: "settings.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 8192);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.object({
    action: z.enum([
      "flush_cache",
      "bump_global_calendar_version",
      "record_health_snapshot",
    ]),
  });

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) return noStoreJson({ error: "Invalid health action" }, { status: 400 });

  const admin = createSupabaseAdminClient();
  const cfg = await getPortalConfig({ bypassCache: true });

  if (parsed.data.action === "flush_cache") {
    invalidatePortalConfigCache();
    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "system.cache.flush",
      module: "system_health",
    });
    return noStoreJson({ ok: true, message: "Server configuration cache cleared." });
  }

  if (parsed.data.action === "bump_global_calendar_version") {
    const nextVersion = (cfg.globalCalendarVersion ?? 1) + 1;
    const { error: bumpError } = await admin
      .from("system_settings")
      .update({ global_calendar_version: nextVersion })
      .eq("key", "default");
    if (bumpError) {
      return noStoreJson(
        { error: "Unable to update global calendar version." },
        { status: 500 }
      );
    }
    invalidatePortalConfigCache();
    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "global_calendar.version_bump",
      module: "global_calendar",
      after: { version: nextVersion },
    });
    return noStoreJson({ ok: true, globalCalendarVersion: nextVersion });
  }

  const { data: snap, error: snapshotError } = await admin
    .from("system_health_snapshots")
    .insert({
      overall_status: "healthy",
      checks: { recordedBy: gate.admin.loginId } as Json,
    })
    .select("*")
    .single();
  if (snapshotError || !snap) {
    return noStoreJson(
      { error: "Unable to record health snapshot." },
      { status: 500 }
    );
  }
  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "system.health_snapshot.record",
    module: "system_health",
    targetId: snap.id,
  });
  return noStoreJson({ snapshot: snap });
}

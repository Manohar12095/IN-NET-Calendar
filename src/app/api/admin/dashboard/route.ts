import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireAdminApiAccess } from "@/lib/admin/auth";
import { getPortalConfig } from "@/lib/admin/portal-config";
import { isAiConfigured } from "@/lib/ai/provider";
import { noStoreJson } from "@/lib/security/request-guard";

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "dashboard.read",
  });
  if (!gate.ok) return gate.response;

  const admin = createSupabaseAdminClient();
  const now = new Date();
  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const fifteenMinAgo = new Date(now.getTime() - 15 * 60_000).toISOString();

  const [
    totalUsersRes,
    activeUsersRes,
    suspendedUsersRes,
    newTodayRes,
    newWeekRes,
    newMonthRes,
    totalVisitorsRes,
    returningVisitorsRes,
    activeSessionsRes,
    personalEventsRes,
    globalEventsRes,
    festivalsRes,
    remindersRes,
    completedTasksRes,
    pendingTasksRes,
    totalEnquiriesRes,
    unresolvedEnquiriesRes,
    aiConvsRes,
    failedIntegrationsRes,
    failedJobsRes,
    latestEnquiriesRes,
    unansweredRes,
    geoCountriesRes,
    backupsRes,
    config,
  ] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin.from("profiles").select("id", { count: "exact", head: true }).eq("account_status", "active"),
    admin.from("profiles").select("id", { count: "exact", head: true }).neq("account_status", "active"),
    admin.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", startOfDay),
    admin.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", sevenDaysAgo),
    admin.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", thirtyDaysAgo),
    admin.from("visitor_sessions").select("id", { count: "exact", head: true }),
    admin.from("visitor_sessions").select("id", { count: "exact", head: true }).eq("is_returning", true),
    admin.from("user_device_sessions").select("id", { count: "exact", head: true }).is("revoked_at", null).gte("last_active_at", fifteenMinAgo),
    admin.from("events").select("id", { count: "exact", head: true }).is("deleted_at", null),
    admin.from("calendar_events").select("id", { count: "exact", head: true }).is("deleted_at", null),
    admin.from("calendar_events").select("id", { count: "exact", head: true }).is("deleted_at", null).in("category_slug", ["religious_festival", "cultural_festival", "district_festival"]),
    admin.from("reminders").select("id", { count: "exact", head: true }).is("deleted_at", null),
    admin.from("tasks").select("id", { count: "exact", head: true }).is("deleted_at", null).eq("status", "completed"),
    admin.from("tasks").select("id", { count: "exact", head: true }).is("deleted_at", null).in("status", ["todo", "in_progress"]),
    admin.from("enquiries").select("id", { count: "exact", head: true }).is("deleted_at", null),
    admin.from("enquiries").select("id", { count: "exact", head: true }).is("deleted_at", null).in("status", ["new", "read", "in_progress"]),
    admin.from("ai_conversations").select("id", { count: "exact", head: true }),
    admin.from("external_calendar_connections").select("id", { count: "exact", head: true }).eq("status", "error"),
    admin.from("calendar_sync_jobs").select("id", { count: "exact", head: true }).eq("status", "failed"),
    admin.from("enquiries").select("id, name, email, subject, message, status, assigned_admin_id, created_at").is("deleted_at", null).order("created_at", { ascending: false }).limit(8),
    admin.from("ai_unanswered_questions").select("*").order("created_at", { ascending: false }).limit(12),
    admin.from("countries").select("code", { count: "exact", head: true }),
    admin.from("system_backups").select("id", { count: "exact", head: true }),
    getPortalConfig(),
  ]);

  const totalVisitors = totalVisitorsRes.count ?? 0;
  const returningVisitors = returningVisitorsRes.count ?? 0;
  const personalCount = personalEventsRes.count ?? 0;
  const globalCount = globalEventsRes.count ?? 0;

  const setupChecklist = [
    { key: "database", label: "Database connected", ready: !totalUsersRes.error },
    { key: "auth", label: "Authentication & RBAC active", ready: true },
    {
      key: "email",
      label: "Email service connected",
      ready: Boolean(process.env.RESEND_API_KEY?.trim()),
    },
    {
      key: "push",
      label: "Push notification keys configured",
      ready: Boolean(
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
          process.env.VAPID_PRIVATE_KEY?.trim()
      ),
    },
    { key: "ai", label: "AI provider configured", ready: isAiConfigured() },
    {
      key: "global_events",
      label: "Global event encyclopedia imported",
      ready: globalCount > 0,
    },
    {
      key: "regional_packages",
      label: "Regional geography & calendars ready",
      ready: (geoCountriesRes.count ?? 0) > 0,
    },
    {
      key: "google_calendar",
      label: "Google Calendar OAuth configured",
      ready: Boolean(
        process.env.GOOGLE_CLIENT_ID?.trim() &&
          process.env.GOOGLE_CLIENT_SECRET?.trim()
      ),
    },
    {
      key: "outlook_calendar",
      label: "Microsoft Outlook Calendar OAuth configured",
      ready: Boolean(
        process.env.MICROSOFT_CLIENT_ID?.trim() &&
          process.env.MICROSOFT_CLIENT_SECRET?.trim()
      ),
    },
    {
      key: "backup",
      label: "System backup snapshot created",
      ready: (backupsRes.count ?? 0) > 0,
    },
    {
      key: "security",
      label: "Admin portal hidden slug customized",
      ready: config.adminPortalSlug !== "admin",
    },
  ];

  const stats = {
    totalUsers: totalUsersRes.count ?? 0,
    activeUsers: activeUsersRes.count ?? 0,
    inactiveUsers: suspendedUsersRes.count ?? 0,
    newToday: newTodayRes.count ?? 0,
    newWeek: newWeekRes.count ?? 0,
    newMonth: newMonthRes.count ?? 0,
    totalVisitors,
    uniqueVisitors: Math.max(totalVisitors - returningVisitors, 0),
    returningVisitors,
    activeSessions: activeSessionsRes.count ?? 0,
    totalCalendarEvents: personalCount + globalCount,
    totalPersonalEvents: personalCount,
    totalGlobalEvents: globalCount,
    totalFestivals: festivalsRes.count ?? 0,
    totalReminders: remindersRes.count ?? 0,
    completedTasks: completedTasksRes.count ?? 0,
    pendingTasks: pendingTasksRes.count ?? 0,
    totalEnquiries: totalEnquiriesRes.count ?? 0,
    unresolvedEnquiries: unresolvedEnquiriesRes.count ?? 0,
    aiConversations: aiConvsRes.count ?? 0,
    failedIntegrations: failedIntegrationsRes.count ?? 0,
    failedJobs: failedJobsRes.count ?? 0,
    systemHealth:
      (failedIntegrationsRes.count ?? 0) > 0 || (failedJobsRes.count ?? 0) > 0
        ? "degraded"
        : "healthy",
  };

  return noStoreJson({
    stats,
    latestEnquiries: latestEnquiriesRes.data ?? [],
    unansweredQuestions: unansweredRes.data ?? [],
    setupChecklist,
  });
}

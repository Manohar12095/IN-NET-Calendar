import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireAdminApiAccess } from "@/lib/admin/auth";
import { noStoreJson } from "@/lib/security/request-guard";

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "activity.read",
  });
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const userId = url.searchParams.get("userId")?.trim() || "";
  const activityType = url.searchParams.get("activityType")?.trim() || "";
  const entityId = url.searchParams.get("entityId")?.trim() || "";
  const page = Math.max(Number(url.searchParams.get("page") ?? 1), 1);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 40), 1), 100);
  const offset = (page - 1) * limit;

  const admin = createSupabaseAdminClient();
  const fifteenMinAgo = new Date(Date.now() - 15 * 60_000).toISOString();

  let userActQuery = admin
    .from("user_activity_logs")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (userId) userActQuery = userActQuery.eq("user_id", userId);
  if (activityType) userActQuery = userActQuery.eq("activity_type", activityType);
  if (entityId) userActQuery = userActQuery.eq("entity_id", entityId);

  const [
    activityRes,
    loginsRes,
    activeSessionsRes,
    apiRequestsRes,
    syncJobsRes,
    adminLogsRes,
  ] = await Promise.all([
    userActQuery,
    admin
      .from("user_login_history")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30),
    admin
      .from("user_device_sessions")
      .select("*")
      .is("revoked_at", null)
      .gte("last_active_at", fifteenMinAgo)
      .order("last_active_at", { ascending: false })
      .limit(50),
    admin
      .from("api_requests")
      .select("id, user_id, actor_type, method, path, status_code, duration_ms, created_at")
      .order("created_at", { ascending: false })
      .limit(30),
    admin
      .from("calendar_sync_jobs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20),
    admin
      .from("admin_activity_logs")
      .select("id, admin_login_id, action, module, target_id, created_at")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  return noStoreJson({
    activities: activityRes.data ?? [],
    totalActivities: activityRes.count ?? 0,
    page,
    limit,
    recentLogins: loginsRes.data ?? [],
    activeSessions: activeSessionsRes.data ?? [],
    apiRequests: apiRequestsRes.data ?? [],
    syncJobs: syncJobsRes.data ?? [],
    adminActions: adminLogsRes.data ?? [],
  });
}

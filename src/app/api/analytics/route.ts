import { computeAnalyticsMetrics } from "@/lib/analytics/metrics";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError, requireHumanSession } from "@/lib/security/route-helper";

export async function GET(request: Request): Promise<Response> {
  try {
    const auth = await requireHumanSession("analytics:read", 60);
    if (!auth.ok) return auth.response;

    const { db, ctx } = auth.value;
    const rangeParam = new URL(request.url).searchParams.get("range");
    const rangeDays =
      rangeParam === "90d" ? 90 : rangeParam === "30d" ? 30 : 14;

    const [{ data: profile }, { data: tasks }, { data: categories }] =
      await Promise.all([
        db
          .from("profiles")
          .select("timezone")
          .eq("id", ctx.userId)
          .maybeSingle(),
        db
          .from("tasks")
          .select("*")
          .eq("user_id", ctx.userId)
          .is("deleted_at", null),
        db
          .from("categories")
          .select("*")
          .eq("user_id", ctx.userId),
      ]);

    const payload = computeAnalyticsMetrics(
      tasks ?? [],
      categories ?? [],
      profile?.timezone ?? "UTC",
      rangeDays
    );

    return noStoreJson(payload as unknown as Record<string, unknown>);
  } catch (err) {
    return handleOperationError(err, "Failed to compute analytics");
  }
}

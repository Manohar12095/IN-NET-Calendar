import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireAdminApiAccess } from "@/lib/admin/auth";
import { noStoreJson } from "@/lib/security/request-guard";
import { escapeCsvCell } from "@/lib/security/query";

function bucketKey(isoDate: string, granularity: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "unknown";
  if (granularity === "hourly") {
    return `${d.toISOString().slice(0, 13)}:00`;
  }
  if (granularity === "weekly") {
    const day = d.getUTCDay();
    const monday = new Date(d);
    monday.setUTCDate(d.getUTCDate() - ((day + 6) % 7));
    return monday.toISOString().slice(0, 10);
  }
  if (granularity === "monthly") {
    return d.toISOString().slice(0, 7);
  }
  if (granularity === "yearly") {
    return d.toISOString().slice(0, 4);
  }
  return d.toISOString().slice(0, 10);
}

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "analytics.read",
  });
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const rawGranularity = url.searchParams.get("granularity") || "daily";
  const granularity = ["hourly", "daily", "weekly", "monthly", "yearly"].includes(
    rawGranularity
  )
    ? rawGranularity
    : "daily";
  const rawFrom =
    url.searchParams.get("from") ||
    new Date(Date.now() - 30 * 86_400_000).toISOString();
  const rawTo = url.searchParams.get("to") || new Date().toISOString();
  if (
    Number.isNaN(Date.parse(rawFrom)) ||
    Number.isNaN(Date.parse(rawTo))
  ) {
    return noStoreJson({ error: "Invalid date range" }, { status: 400 });
  }
  const from = new Date(rawFrom).toISOString();
  const to = new Date(rawTo).toISOString();
  const format = url.searchParams.get("format") || "";

  const admin = createSupabaseAdminClient();
  const [sessionsRes, eventsRes, profilesRes, loginsRes] = await Promise.all([
    admin
      .from("visitor_sessions")
      .select("*")
      .gte("started_at", from)
      .lte("started_at", to)
      .order("started_at", { ascending: false })
      .limit(2000),
    admin
      .from("visitor_events")
      .select("*")
      .gte("created_at", from)
      .lte("created_at", to)
      .order("created_at", { ascending: false })
      .limit(5000),
    admin
      .from("profiles")
      .select("created_at")
      .gte("created_at", from)
      .lte("created_at", to)
      .limit(2000),
    admin
      .from("user_login_history")
      .select("created_at, success")
      .gte("created_at", from)
      .lte("created_at", to)
      .limit(2000),
  ]);

  const sessions = sessionsRes.data ?? [];
  const events = eventsRes.data ?? [];

  if (format === "csv") {
    const header = [
      "SessionKey",
      "Returning",
      "EntryPath",
      "ExitPath",
      "Source",
      "Device",
      "OS",
      "Browser",
      "Country",
      "Region",
      "City",
      "DurationSec",
      "PageViews",
      "StartedAt",
    ].join(",");
    const lines = sessions.map((s) =>
      [
        s.session_key,
        s.is_returning,
        s.entry_path ?? "",
        s.exit_path ?? "",
        s.traffic_source ?? "",
        s.device_category ?? "",
        s.os_name ?? "",
        s.browser_name ?? "",
        s.country ?? "",
        s.region ?? "",
        s.city ?? "",
        s.duration_seconds,
        s.page_views_count,
        s.started_at,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    return new NextResponse([header, ...lines].join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="innet-visitor-analytics.csv"',
        "Cache-Control": "no-store",
      },
    });
  }

  const seriesMap = new Map<
    string,
    {
      bucket: string;
      visits: number;
      newVisitors: number;
      returningVisitors: number;
      pageViews: number;
      registrations: number;
      logins: number;
    }
  >();

  const ensureBucket = (bucket: string) => {
    let entry = seriesMap.get(bucket);
    if (!entry) {
      entry = {
        bucket,
        visits: 0,
        newVisitors: 0,
        returningVisitors: 0,
        pageViews: 0,
        registrations: 0,
        logins: 0,
      };
      seriesMap.set(bucket, entry);
    }
    return entry;
  };

  const countBy = (arr: Array<string | null | undefined>) => {
    const map = new Map<string, number>();
    for (const v of arr) {
      const key = v?.trim() || "Unknown";
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  };

  let totalPageViews = 0;
  let durationSum = 0;

  for (const s of sessions) {
    const b = ensureBucket(bucketKey(s.started_at, granularity));
    b.visits += 1;
    if (s.is_returning) b.returningVisitors += 1;
    else b.newVisitors += 1;
    totalPageViews += s.page_views_count ?? 1;
    durationSum += s.duration_seconds ?? 0;
  }

  for (const ev of events) {
    const b = ensureBucket(bucketKey(ev.created_at, granularity));
    if (ev.event_type === "page_view") b.pageViews += 1;
  }
  for (const p of profilesRes.data ?? []) {
    ensureBucket(bucketKey(p.created_at, granularity)).registrations += 1;
  }
  for (const l of loginsRes.data ?? []) {
    if (l.success) ensureBucket(bucketKey(l.created_at, granularity)).logins += 1;
  }

  const timeSeries = Array.from(seriesMap.values()).sort((a, b) =>
    a.bucket.localeCompare(b.bucket)
  );

  return noStoreJson({
    summary: {
      totalVisits: sessions.length,
      uniqueVisitors: sessions.filter((s) => !s.is_returning).length,
      returningVisitors: sessions.filter((s) => s.is_returning).length,
      totalPageViews: events.length || totalPageViews,
      avgDurationSeconds:
        sessions.length > 0 ? Math.round(durationSum / sessions.length) : 0,
    },
    timeSeries,
    topPages: countBy(events.map((e) => e.path)),
    calendarViews: countBy(
      events.filter((e) => e.calendar_view).map((e) => e.calendar_view)
    ),
    topFeatures: countBy(
      events.filter((e) => e.feature_name).map((e) => e.feature_name)
    ),
    devices: countBy(sessions.map((s) => s.device_category)),
    operatingSystems: countBy(sessions.map((s) => s.os_name)),
    browsers: countBy(sessions.map((s) => s.browser_name)),
    countries: countBy(sessions.map((s) => s.country)),
    trafficSources: countBy(sessions.map((s) => s.traffic_source)),
    recentSessions: sessions.slice(0, 50),
  });
}

"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface AnalyticsPayload {
  summary: {
    totalVisits: number;
    uniqueVisitors: number;
    returningVisitors: number;
    totalPageViews: number;
    avgDurationSeconds: number;
  };
  timeSeries: Array<{
    bucket: string;
    visits: number;
    newVisitors: number;
    returningVisitors: number;
    pageViews: number;
  }>;
  topPages: Array<{ name: string; count: number }>;
  calendarViews: Array<{ name: string; count: number }>;
  topFeatures: Array<{ name: string; count: number }>;
  devices: Array<{ name: string; count: number }>;
  operatingSystems: Array<{ name: string; count: number }>;
  browsers: Array<{ name: string; count: number }>;
  countries: Array<{ name: string; count: number }>;
  trafficSources: Array<{ name: string; count: number }>;
  recentSessions: Array<{
    id: string;
    entry_path: string | null;
    exit_path: string | null;
    device_category: string | null;
    browser_name: string | null;
    country: string | null;
    duration_seconds: number;
    page_views_count: number;
    started_at: string;
  }>;
}

export function AdminAnalyticsWorkspace() {
  const [granularity, setGranularity] = useState<"hourly" | "daily" | "weekly" | "monthly" | "yearly">("daily");
  const [from, setFrom] = useState(() =>
    new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10)
  );
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<AnalyticsPayload | null>(null);

  const load = useCallback(async () => {
    const p = new URLSearchParams({
      granularity,
      from: `${from}T00:00:00.000Z`,
      to: `${to}T23:59:59.999Z`,
    });
    const res = await fetch(`/api/admin/analytics?${p.toString()}`);
    if (res.ok) setData((await res.json()) as AnalyticsPayload);
  }, [from, granularity, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const breakdownBlocks = [
    { title: "Popular Pages", items: data?.topPages ?? [] },
    { title: "Most-Used Calendar Views", items: data?.calendarViews ?? [] },
    { title: "Most-Used Features", items: data?.topFeatures ?? [] },
    { title: "Devices", items: data?.devices ?? [] },
    { title: "Countries", items: data?.countries ?? [] },
    { title: "Browsers & OS", items: [...(data?.browsers ?? []), ...(data?.operatingSystems ?? [])].slice(0, 10) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Visitors & Traffic Analytics</h1>
          <p className="text-xs text-zinc-400">
            Consent-based analytics without covert fingerprinting · hourly through yearly metrics
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-36 h-8 text-xs bg-zinc-900 border-zinc-700 text-white" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-36 h-8 text-xs bg-zinc-900 border-zinc-700 text-white" />
          <Button size="sm" variant="outline" onClick={() => void load()} className="h-8 border-zinc-700 text-zinc-200">
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
          <a href={`/api/admin/analytics?format=csv&from=${from}T00:00:00.000Z&to=${to}T23:59:59.999Z`}>
            <Button size="sm" className="h-8 bg-indigo-600 text-white">
              <Download className="mr-1.5 h-3.5 w-3.5" />
              CSV Export
            </Button>
          </a>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: "Total Visits", value: data?.summary.totalVisits ?? 0 },
          { label: "Unique Visitors", value: data?.summary.uniqueVisitors ?? 0 },
          { label: "Returning Visitors", value: data?.summary.returningVisitors ?? 0 },
          { label: "Page Views", value: data?.summary.totalPageViews ?? 0 },
          { label: "Avg Session", value: `${data?.summary.avgDurationSeconds ?? 0}s` },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4">
            <p className="text-xs text-zinc-400">{kpi.label}</p>
            <p className="text-2xl font-bold text-white mt-1">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">New vs Returning Visitors</h2>
          <div className="flex gap-1">
            {(["hourly", "daily", "weekly", "monthly", "yearly"] as const).map((g) => (
              <Button
                key={g}
                size="sm"
                onClick={() => setGranularity(g)}
                className={
                  granularity === g
                    ? "bg-indigo-600 text-white h-7 text-xs capitalize"
                    : "bg-zinc-950 border border-zinc-800 text-zinc-300 h-7 text-xs capitalize"
                }
              >
                {g}
              </Button>
            ))}
          </div>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.timeSeries ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="bucket" stroke="#71717a" fontSize={11} />
              <YAxis stroke="#71717a" fontSize={11} />
              <Tooltip contentStyle={{ backgroundColor: "#09090b", borderColor: "#27272a", fontSize: "12px" }} />
              <Bar dataKey="newVisitors" name="New Visitors" fill="#6366f1" />
              <Bar dataKey="returningVisitors" name="Returning Visitors" fill="#10b981" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {breakdownBlocks.map((block) => (
          <div key={block.title} className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              {block.title}
            </h3>
            {block.items.length === 0 ? (
              <p className="text-xs text-zinc-500">No data recorded yet.</p>
            ) : (
              block.items.map((item) => (
                <div key={item.name} className="flex items-center justify-between text-xs py-1 border-b border-zinc-800/50 last:border-0">
                  <span className="text-zinc-200 truncate pr-2">{item.name}</span>
                  <span className="font-mono text-indigo-400">{item.count}</span>
                </div>
              ))
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

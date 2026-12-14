"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Flame, Loader2, RefreshCcw, Target, TrendingUp } from "lucide-react";
import type { AnalyticsMetricsPayload } from "@/lib/analytics/metrics";

export function AnalyticsWorkspace() {
  const [range, setRange] = useState<"14d" | "30d" | "90d">("14d");

  const { data, isLoading, error } = useQuery<AnalyticsMetricsPayload>({
    queryKey: ["analytics", range],
    queryFn: async () => {
      const res = await fetch(`/api/analytics?range=${range}`);
      if (!res.ok) throw new Error("Failed to load analytics");
      return (await res.json()) as AnalyticsMetricsPayload;
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
          <p className="text-sm text-muted-foreground">
            Completion velocity, carried-forward insights, and peak focus hours
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1 text-xs">
          {(["14d", "30d", "90d"] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setRange(opt)}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                range === opt
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt === "14d" ? "14 Days" : opt === "30d" ? "30 Days" : "90 Days"}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-border bg-card">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : error || !data ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-600 dark:text-red-300">
          Unable to load analytics metrics right now.
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Completion Rate</span>
                <Target className="h-4 w-4 text-accent" />
              </div>
              <div className="mt-2 text-2xl font-bold">
                {data.summary.completionRate}%
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {data.summary.completedTasks} of {data.summary.totalTasks} tasks done
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Active Streak</span>
                <Flame className="h-4 w-4 text-amber-500" />
              </div>
              <div className="mt-2 text-2xl font-bold">
                {data.summary.streakDays} day{data.summary.streakDays === 1 ? "" : "s"}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Consecutive days finishing tasks
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Peak Output</span>
                <TrendingUp className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="mt-2 text-2xl font-bold">
                {data.summary.bestWeekday} · {data.summary.bestHourLabel}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Strongest weekday &amp; hour
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Carried Forward</span>
                <RefreshCcw className="h-4 w-4 text-sky-500" />
              </div>
              <div className="mt-2 text-2xl font-bold">
                {data.summary.carriedForwardTasks}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {data.summary.totalCarriedCount} total rollovers logged
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-4 text-sm font-semibold">
                Completion vs. Created Trend
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.completionTrend}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="completed"
                      name="Completed"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.2}
                    />
                    <Area
                      type="monotone"
                      dataKey="created"
                      name="Created"
                      stroke="#3b82f6"
                      fill="#3b82f6"
                      fillOpacity={0.12}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-4 text-sm font-semibold">
                Most Productive Day of Week
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.byWeekday}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="completed"
                      name="Completed"
                      fill="#6366f1"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-4 text-sm font-semibold">Category Distribution</h2>
              {data.byCategory.length === 0 ? (
                <p className="py-12 text-center text-xs text-muted-foreground">
                  Create or complete tasks to view category breakdown.
                </p>
              ) : (
                <div className="grid items-center gap-4 sm:grid-cols-2">
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.byCategory.map((c) => ({
                            ...c,
                            total: c.completed + c.open,
                          }))}
                          dataKey="total"
                          nameKey="name"
                          innerRadius={45}
                          outerRadius={78}
                        >
                          {data.byCategory.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2 text-xs">
                    {data.byCategory.map((c) => (
                      <div
                        key={c.name}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: c.color }}
                          />
                          {c.name}
                        </span>
                        <span className="text-muted-foreground">
                          {c.completed} done · {c.open} open
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-4 text-sm font-semibold">
                Productivity by Hour of Day
              </h2>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.byHour}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="hour" tick={{ fontSize: 10 }} interval={2} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="completed"
                      name="Completed"
                      fill="#14b8a6"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

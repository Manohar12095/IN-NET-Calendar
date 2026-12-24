"use client";

import { useState } from "react";
import Link from "next/link";
import { formatInTimeZone } from "date-fns-tz";
import {
  AlertOctagon,
  ArrowDown,
  ArrowUp,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Globe,
  ListTodo,
  Plus,
  RefreshCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { getGreetingInTimezone } from "@/lib/date/timezone";
import {
  useDailySummaryQuery,
  useUpdateTaskMutation,
} from "@/hooks/use-planning-queries";
import { useUiStore } from "@/stores/ui-store";
import type { ProfileRow, SettingsRow } from "@/types/database";
import { UrgencyBadge } from "@/components/tasks/UrgencyBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LiveClock } from "@/components/dashboard/LiveClock";
import { MiniCalendar } from "@/components/dashboard/MiniCalendar";
import { DashboardRobotMascot } from "@/components/dashboard/DashboardRobotMascot";

interface DashboardClientProps {
  profile: ProfileRow;
  settings: SettingsRow;
  initialNowIso: string;
}

type WidgetId =
  | "today_tasks"
  | "upcoming"
  | "calendar_mini"
  | "timeline"
  | "carried_forward"
  | "ai_daily_plan"
  | "productivity";

const DEFAULT_WIDGETS: WidgetId[] = [
  "today_tasks",
  "timeline",
  "upcoming",
  "carried_forward",
  "calendar_mini",
  "ai_daily_plan",
  "productivity",
];

const WIDGET_LABELS: Record<WidgetId, string> = {
  today_tasks: "Today's Tasks",
  timeline: "Today's Schedule Timeline",
  upcoming: "Upcoming Events (7d)",
  carried_forward: "Carried Forward Tasks",
  calendar_mini: "Mini Calendar",
  ai_daily_plan: "AI Daily Plan",
  productivity: "Productivity Snapshot",
};

function normalizeWidgets(raw: unknown): WidgetId[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_WIDGETS;
  const valid = raw.filter(
    (item): item is WidgetId =>
      typeof item === "string" && item in WIDGET_LABELS
  );
  return valid.length > 0 ? valid : DEFAULT_WIDGETS;
}

export function DashboardClient({
  profile,
  settings,
  initialNowIso,
}: DashboardClientProps) {
  const initialDate = new Date(initialNowIso);
  const greeting = getGreetingInTimezone(initialDate, profile.timezone);
  const formattedDate = formatInTimeZone(
    initialDate,
    profile.timezone,
    "EEEE, MMMM d, yyyy"
  );

  const { setOmniboxOpen, openAiDrawerWithPrompt } = useUiStore();
  const summaryQuery = useDailySummaryQuery();
  const updateTask = useUpdateTaskMutation();

  const [widgets, setWidgets] = useState<WidgetId[]>(() =>
    normalizeWidgets(settings.dashboard_widgets)
  );
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const summary = summaryQuery.data;
  const timeFmt = settings.time_format === "24h" ? "HH:mm" : "h:mm a";

  const counters = [
    {
      label: "Remaining today",
      value: summary?.counters.remainingToday ?? 0,
      hint: "Tasks due today",
      icon: ListTodo,
      accentClass: "text-primary",
    },
    {
      label: "Completed",
      value: summary?.counters.completedToday ?? 0,
      hint: "Finished today",
      icon: CheckCircle2,
      accentClass: "text-emerald-500",
    },
    {
      label: "Overdue",
      value: summary?.counters.overdue ?? 0,
      hint: "Needs attention",
      icon: AlertOctagon,
      accentClass: "text-amber-500",
    },
    {
      label: "High urgency",
      value: summary?.counters.highUrgency ?? 0,
      hint: "Emergency or High",
      icon: Flame,
      accentClass: "text-destructive",
    },
  ];

  const persistWidgets = async (next: WidgetId[]) => {
    setWidgets(next);
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dashboard_widgets: next }),
    }).catch(() => undefined);
  };

  const toggleWidget = (id: WidgetId) => {
    const exists = widgets.includes(id);
    if (exists && widgets.length <= 1) return;
    const next = exists ? widgets.filter((w) => w !== id) : [...widgets, id];
    void persistWidgets(next);
  };

  const moveWidget = (id: WidgetId, dir: -1 | 1) => {
    const idx = widgets.indexOf(id);
    if (idx < 0) return;
    const target = idx + dir;
    if (target < 0 || target >= widgets.length) return;
    const next = [...widgets];
    const [removed] = next.splice(idx, 1);
    if (removed) next.splice(target, 0, removed);
    void persistWidgets(next);
  };

  const renderWidget = (id: WidgetId) => {
    switch (id) {
      case "today_tasks": {
        const items = summary?.todayTasks ?? [];
        return (
          <Card key={id}>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Today&apos;s Tasks</CardTitle>
                <CardDescription>
                  Auto-ranked by urgency and deadline
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={items.length > 0 ? "default" : "muted"}>
                  {items.length} open
                </Badge>
                <Button size="sm" variant="outline" onClick={() => setOmniboxOpen(true)}>
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 px-6 py-8 text-center">
                  <ListTodo className="mb-2 h-7 w-7 text-muted-foreground/70" />
                  <p className="text-sm font-medium text-foreground">
                    No open tasks scheduled for today
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Press <kbd className="rounded bg-muted px-1 font-mono">Ctrl+K</kbd> to quick-add one anytime.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {items.slice(0, 6).map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2 text-sm"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          updateTask.mutate({
                            id: task.id,
                            data: { status: "completed" },
                          })
                        }
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <Circle className="h-4 w-4 shrink-0 text-muted-foreground hover:text-emerald-500" />
                        <span className="truncate font-medium">{task.title}</span>
                      </button>
                      <div className="flex shrink-0 items-center gap-2">
                        {task.due_at && task.due_time_set && (
                          <span className="text-xs text-muted-foreground">
                            {formatInTimeZone(new Date(task.due_at), profile.timezone, timeFmt)}
                          </span>
                        )}
                        <UrgencyBadge urgency={task.effective_urgency} />
                      </div>
                    </div>
                  ))}
                  {items.length > 6 && (
                    <Link
                      href="/today"
                      className="block pt-1 text-center text-xs font-medium text-primary hover:underline"
                    >
                      View all {items.length} tasks in Today →
                    </Link>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        );
      }

      case "timeline": {
        const todayDateKey = summary?.dateKey;
        const todayEvents = (summary?.upcomingEvents ?? []).filter((ev) =>
          todayDateKey
            ? formatInTimeZone(new Date(ev.start_at), profile.timezone, "yyyy-MM-dd") ===
              todayDateKey
            : false
        );
        const todayGlobals = (summary?.upcomingGlobalEvents ?? []).filter((ge) =>
          todayDateKey
            ? ge.startDate <= todayDateKey && ge.endDate >= todayDateKey
            : false
        );
        return (
          <Card key={id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Today&apos;s Schedule Timeline</CardTitle>
                <CardDescription>Events, regional observances &amp; focus blocks today</CardDescription>
              </div>
              <Link href="/calendar" className="text-xs font-medium text-primary hover:underline">
                Open Calendar
              </Link>
            </CardHeader>
            <CardContent>
              {todayEvents.length === 0 && todayGlobals.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-4 text-xs text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>Your schedule timeline is wide open today.</span>
                </div>
              ) : (
                <div className="space-y-2 border-l-2 border-primary/40 pl-3">
                  {todayGlobals.map((ge) => (
                    <div
                      key={ge.instanceId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold flex items-center gap-1.5">
                          <Globe className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                          {ge.canonicalName}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {ge.sourceLocationLabel} · {ge.calendarSystem}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        Regional / Global
                      </Badge>
                    </div>
                  ))}
                  {todayEvents.map((ev) => (
                    <div
                      key={ev.occurrence_id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{ev.title}</p>
                        {ev.location && (
                          <p className="truncate text-muted-foreground">{ev.location}</p>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-muted-foreground">
                        {ev.all_day
                          ? "All day"
                          : formatInTimeZone(new Date(ev.start_at), profile.timezone, timeFmt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
      }

      case "upcoming": {
        const events = summary?.upcomingEvents ?? [];
        const globalUpcoming = summary?.upcomingGlobalEvents ?? [];
        return (
          <Card key={id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Upcoming Events (7 days)</CardTitle>
                <CardDescription>Personal, synced &amp; regional occurrences</CardDescription>
              </div>
              <Badge variant={events.length + globalUpcoming.length > 0 ? "default" : "muted"}>
                {events.length + globalUpcoming.length} items
              </Badge>
            </CardHeader>
            <CardContent>
              {events.length === 0 && globalUpcoming.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 px-6 py-8 text-center">
                  <CalendarDays className="mb-2 h-7 w-7 text-muted-foreground/70" />
                  <p className="text-sm font-medium">Your next 7 days are clear</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {events.slice(0, 5).map((ev) => (
                    <div
                      key={ev.occurrence_id}
                      className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium">{ev.title}</span>
                      <span className="shrink-0 text-muted-foreground">
                        {formatInTimeZone(
                          new Date(ev.start_at),
                          profile.timezone,
                          ev.all_day ? "EEE, MMM d" : `EEE, MMM d · ${timeFmt}`
                        )}
                      </span>
                    </div>
                  ))}
                  {globalUpcoming.slice(0, 4).map((ge) => (
                    <div
                      key={ge.instanceId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium flex items-center gap-1.5">
                        <Globe className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                        {ge.canonicalName}
                      </span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {ge.startDate} · {ge.sourceLocationLabel}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
      }

      case "carried_forward": {
        const carried = summary?.carriedForwardTasks ?? [];
        return (
          <Card key={id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-1.5">
                  <RefreshCcw className="h-4 w-4 text-sky-500" />
                  Carried Forward
                </CardTitle>
                <CardDescription>Auto-rolled incomplete tasks</CardDescription>
              </div>
              <Badge variant={carried.length > 0 ? "default" : "muted"}>
                {carried.length}
              </Badge>
            </CardHeader>
            <CardContent>
              {carried.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No carried-forward backlog — clean slate!
                </p>
              ) : (
                <div className="space-y-1.5">
                  {carried.slice(0, 5).map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-lg border border-border px-3 py-1.5 text-xs"
                    >
                      <span className="truncate font-medium">{t.title}</span>
                      <span className="text-muted-foreground">
                        ×{t.carried_count} day{t.carried_count === 1 ? "" : "s"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
      }

      case "calendar_mini":
        return (
          <Card key={id}>
            <CardHeader>
              <CardTitle>Mini Calendar</CardTitle>
              <CardDescription>
                Week starts on <span className="capitalize">{settings.week_start}</span>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <MiniCalendar
                timezone={profile.timezone}
                weekStart={settings.week_start}
                initialNowIso={initialNowIso}
              />
            </CardContent>
          </Card>
        );

      case "ai_daily_plan":
        return (
          <Card key={id} className="border-accent/30 bg-accent/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-accent" />
                AI Daily Plan
              </CardTitle>
              <CardDescription>
                Let Claude prioritize your overdue items, deadlines, and free focus slots
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                type="button"
                className="w-full"
                onClick={() =>
                  openAiDrawerWithPrompt(
                    "Build my focused daily plan for today based on my tasks, deadlines, carried-forward items, and calendar free slots."
                  )
                }
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                Generate Today&apos;s AI Plan
              </Button>
            </CardContent>
          </Card>
        );

      case "productivity":
        return (
          <Card key={id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-1.5 text-base">
                  <BarChart3 className="h-4 w-4 text-emerald-500" />
                  Productivity Snapshot
                </CardTitle>
                <CardDescription>Daily balance &amp; analytics</CardDescription>
              </div>
              <Link href="/analytics" className="text-xs font-medium text-primary hover:underline">
                Full Charts →
              </Link>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Completed today</span>
                <span className="font-semibold">{summary?.counters.completedToday ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Carried backlog</span>
                <span className="font-semibold">{summary?.counters.carriedForward ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Overdue open</span>
                <span className="font-semibold">{summary?.counters.overdue ?? 0}</span>
              </div>
            </CardContent>
          </Card>
        );
    }
  };

  const mainWidgets = widgets.filter(
    (w) =>
      w === "today_tasks" ||
      w === "timeline" ||
      w === "upcoming" ||
      w === "carried_forward"
  );
  const sideWidgets = widgets.filter(
    (w) =>
      w === "calendar_mini" || w === "ai_daily_plan" || w === "productivity"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="outline">IN NET Workspace</Badge>
            <span className="text-xs text-muted-foreground">{profile.timezone}</span>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            {greeting}, {profile.name ?? "Planner"}
          </h2>
          <p className="text-sm text-muted-foreground">{formattedDate}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setCustomizeOpen((o) => !o)}
          >
            <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" />
            Customize Widgets
          </Button>
          <LiveClock
            timezone={profile.timezone}
            timeFormat={settings.time_format}
            initialNowIso={initialNowIso}
          />
        </div>
      </div>

      {customizeOpen && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Dashboard Layout &amp; Widgets</CardTitle>
            <CardDescription className="text-xs">
              Toggle widgets or reorder cards — synced automatically to your settings
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(Object.keys(WIDGET_LABELS) as WidgetId[]).map((wId) => {
              const active = widgets.includes(wId);
              const idx = widgets.indexOf(wId);
              return (
                <div
                  key={wId}
                  className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-xs"
                >
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggleWidget(wId)}
                    />
                    <span className="font-medium">{WIDGET_LABELS[wId]}</span>
                  </label>
                  {active && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveWidget(wId, -1)}
                        className="rounded p-1 hover:bg-muted disabled:opacity-30"
                        aria-label={`Move ${WIDGET_LABELS[wId]} up`}
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === widgets.length - 1}
                        onClick={() => moveWidget(wId, 1)}
                        className="rounded p-1 hover:bg-muted disabled:opacity-30"
                        aria-label={`Move ${WIDGET_LABELS[wId]} down`}
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* KPI counters */}
      <section
        aria-label="Task summary counters"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {counters.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {item.label}
                </CardTitle>
                <Icon className={`h-4 w-4 ${item.accentClass}`} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums">{item.value}</div>
                <p className="mt-1 text-xs text-muted-foreground">{item.hint}</p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* Main dashboard grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {mainWidgets.map((wId) => renderWidget(wId))}
        </div>
        <div className="space-y-6">{sideWidgets.map((wId) => renderWidget(wId))}</div>
      </div>

      <footer className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
        IN NET Calendar — powered by IN NET CREATIONS · innetcreations@gmail.com
      </footer>

      <DashboardRobotMascot
        userName={profile.name ?? "Planner"}
        greeting={greeting}
        reducedMotion={settings.reduced_motion}
      />
    </div>
  );
}

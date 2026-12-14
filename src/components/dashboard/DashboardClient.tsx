"use client";

import Link from "next/link";
import { formatInTimeZone } from "date-fns-tz";
import {
  AlertOctagon,
  CalendarDays,
  CheckCircle2,
  Flame,
  ListTodo,
  Settings2,
} from "lucide-react";
import { getGreetingInTimezone } from "@/lib/date/timezone";
import type { ProfileRow, SettingsRow } from "@/types/database";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LiveClock } from "@/components/dashboard/LiveClock";
import { MiniCalendar } from "@/components/dashboard/MiniCalendar";
import { DashboardRobotMascot } from "@/components/dashboard/DashboardRobotMascot";

interface DashboardClientProps {
  profile: ProfileRow;
  settings: SettingsRow;
  initialNowIso: string;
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

  const counters = [
    {
      label: "Remaining today",
      value: 0,
      hint: "Tasks due today",
      icon: ListTodo,
      accentClass: "text-primary",
    },
    {
      label: "Completed",
      value: 0,
      hint: "Finished today",
      icon: CheckCircle2,
      accentClass: "text-emerald-500",
    },
    {
      label: "Overdue",
      value: 0,
      hint: "Needs attention",
      icon: AlertOctagon,
      accentClass: "text-amber-500",
    },
    {
      label: "High urgency",
      value: 0,
      hint: "Emergency or High",
      icon: Flame,
      accentClass: "text-destructive",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header: greeting + isolated live clock */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="outline">Phase 1 Foundation</Badge>
            <span className="text-xs text-muted-foreground">
              {profile.timezone}
            </span>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            {greeting}, {profile.name ?? "Planner"}
          </h2>
          <p className="text-sm text-muted-foreground">{formattedDate}</p>
        </div>

        <LiveClock
          timezone={profile.timezone}
          timeFormat={settings.time_format}
          initialNowIso={initialNowIso}
        />
      </div>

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
                <div className="text-2xl font-bold tabular-nums">
                  {item.value}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{item.hint}</p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* Main dashboard grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Today&apos;s Tasks</CardTitle>
                <CardDescription>
                  Sorted by urgency once Tasks Core ships in Phase 2
                </CardDescription>
              </div>
              <Badge variant="muted">Empty</Badge>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
                <ListTodo className="mb-2.5 h-8 w-8 text-muted-foreground/70" />
                <p className="text-sm font-medium text-foreground">
                  No tasks scheduled yet
                </p>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  Your planning database and Row-Level Security are active. Task
                  creation, completion, and urgency sorting unlock in Phase 2.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Upcoming Events (7 days)</CardTitle>
                <CardDescription>
                  Calendar events &amp; timeblocks unlock in Phase 3
                </CardDescription>
              </div>
              <Badge variant="muted">Empty</Badge>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
                <CalendarDays className="mb-2.5 h-8 w-8 text-muted-foreground/70" />
                <p className="text-sm font-medium text-foreground">
                  Your next 7 days are clear
                </p>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  Month, week, day, and agenda views will appear here in Phase 3.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Mini Calendar</CardTitle>
              <CardDescription>
                Week starts on{" "}
                <span className="capitalize">{settings.week_start}</span>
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

          <Card>
            <CardHeader>
              <CardTitle>Workspace Preferences</CardTitle>
              <CardDescription>
                Synced directly to your Postgres settings row
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Theme</span>
                <span className="font-medium capitalize">{settings.theme}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Default view</span>
                <span className="font-medium capitalize">
                  {settings.default_view}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Reduced motion</span>
                <span className="font-medium">
                  {settings.reduced_motion ? "Enabled" : "Off"}
                </span>
              </div>
              <Button asChild variant="outline" size="sm" className="mt-2 w-full">
                <Link href="/settings">
                  <Settings2 className="h-3.5 w-3.5" />
                  Manage Settings
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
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

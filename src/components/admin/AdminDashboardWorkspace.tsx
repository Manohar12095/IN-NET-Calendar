"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Activity,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  Globe,
  Inbox,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface DashboardPayload {
  stats: {
    totalUsers: number;
    activeUsers: number;
    inactiveUsers: number;
    newToday: number;
    newWeek: number;
    newMonth: number;
    totalVisitors: number;
    uniqueVisitors: number;
    returningVisitors: number;
    activeSessions: number;
    totalCalendarEvents: number;
    totalPersonalEvents: number;
    totalGlobalEvents: number;
    totalFestivals: number;
    totalReminders: number;
    completedTasks: number;
    pendingTasks: number;
    totalEnquiries: number;
    unresolvedEnquiries: number;
    aiConversations: number;
    failedIntegrations: number;
    failedJobs: number;
    systemHealth: string;
  };
  latestEnquiries: Array<{
    id: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    status: string;
    created_at: string;
  }>;
  unansweredQuestions: Array<{
    id: string;
    question: string;
    user_language: string;
    ai_response: string | null;
    failure_reason: string | null;
    confidence: number | null;
    conversation_id: string | null;
    status: string;
    created_at: string;
  }>;
  setupChecklist: Array<{ key: string; label: string; ready: boolean }>;
}

interface TrafficSeriesItem {
  bucket: string;
  visits: number;
  newVisitors: number;
  returningVisitors: number;
  pageViews: number;
  registrations: number;
  logins: number;
}

export function AdminDashboardWorkspace({ portalSlug }: { portalSlug: string }) {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [granularity, setGranularity] = useState<
    "hourly" | "daily" | "weekly" | "monthly" | "yearly"
  >("daily");
  const [series, setSeries] = useState<TrafficSeriesItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [kbTarget, setKbTarget] = useState<{ id: string; question: string } | null>(null);
  const [kbTitle, setKbTitle] = useState("");
  const [kbAnswerEn, setKbAnswerEn] = useState("");
  const [kbAnswerTa, setKbAnswerTa] = useState("");
  const [savingKb, setSavingKb] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, anaRes] = await Promise.all([
        fetch("/api/admin/dashboard"),
        fetch(`/api/admin/analytics?granularity=${granularity}`),
      ]);
      if (dashRes.ok) {
        setData((await dashRes.json()) as DashboardPayload);
      }
      if (anaRes.ok) {
        const ana = (await anaRes.json()) as { timeSeries?: TrafficSeriesItem[] };
        setSeries(ana.timeSeries ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [granularity]);

  useEffect(() => {
    void load();
  }, [load]);

  async function promoteToKb() {
    if (!kbTarget || !kbTitle.trim() || !kbAnswerEn.trim()) return;
    setSavingKb(true);
    try {
      const res = await fetch("/api/admin/ai-kb", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "promote_unanswered",
          unanswered_id: kbTarget.id,
          title: kbTitle,
          answer_en: kbAnswerEn,
          answer_ta: kbAnswerTa || null,
        }),
      });
      if (res.ok) {
        setKbTarget(null);
        setKbTitle("");
        setKbAnswerEn("");
        setKbAnswerTa("");
        await load();
      }
    } finally {
      setSavingKb(false);
    }
  }

  const s = data?.stats;

  const cards = [
    {
      label: "Registered Users",
      value: s?.totalUsers ?? 0,
      sub: `${s?.activeUsers ?? 0} active · ${s?.inactiveUsers ?? 0} inactive · +${s?.newToday ?? 0} today`,
      icon: Users,
      tone: "text-indigo-400",
    },
    {
      label: "New Signups (W / M)",
      value: `${s?.newWeek ?? 0} / ${s?.newMonth ?? 0}`,
      sub: `${s?.activeSessions ?? 0} live sessions now`,
      icon: Activity,
      tone: "text-emerald-400",
    },
    {
      label: "Visitors (Uniq / Ret)",
      value: `${s?.totalVisitors ?? 0}`,
      sub: `${s?.uniqueVisitors ?? 0} unique · ${s?.returningVisitors ?? 0} returning`,
      icon: Globe,
      tone: "text-cyan-400",
    },
    {
      label: "Calendar Events",
      value: s?.totalCalendarEvents ?? 0,
      sub: `${s?.totalPersonalEvents ?? 0} personal · ${s?.totalGlobalEvents ?? 0} global · ${s?.totalFestivals ?? 0} festivals`,
      icon: Calendar,
      tone: "text-violet-400",
    },
    {
      label: "Tasks & Reminders",
      value: `${s?.completedTasks ?? 0} / ${(s?.completedTasks ?? 0) + (s?.pendingTasks ?? 0)}`,
      sub: `${s?.pendingTasks ?? 0} pending tasks · ${s?.totalReminders ?? 0} reminders`,
      icon: CheckCircle2,
      tone: "text-teal-400",
    },
    {
      label: "Enquiries & AI Chats",
      value: `${s?.unresolvedEnquiries ?? 0} open`,
      sub: `${s?.totalEnquiries ?? 0} total enquiries · ${s?.aiConversations ?? 0} AI chats`,
      icon: Inbox,
      tone: "text-amber-400",
    },
    {
      label: "Sync & Jobs Health",
      value: s?.systemHealth?.toUpperCase() ?? "HEALTHY",
      sub: `${s?.failedIntegrations ?? 0} failed syncs · ${s?.failedJobs ?? 0} failed jobs`,
      icon: ShieldCheck,
      tone: s?.systemHealth === "healthy" ? "text-emerald-400" : "text-amber-400",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Super Admin Overview
          </h1>
          <p className="text-xs text-zinc-400">
            Real-time database telemetry across users, global calendar intelligence, CMS, AI & integrations
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="border-zinc-700 bg-zinc-900 text-zinc-200"
            onClick={() => window.location.assign("/api/admin/analytics?format=csv")}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export Traffic CSV
          </Button>
          <Button
            size="sm"
            onClick={() => void load()}
            disabled={loading}
            className="bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">{c.label}</span>
                <Icon className={`h-4 w-4 ${c.tone}`} />
              </div>
              <p className="text-2xl font-bold text-white">{c.value}</p>
              <p className="text-[11px] text-zinc-400">{c.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Traffic Analytics Chart */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">
              Traffic, Registrations & Logins
            </h2>
            <p className="text-xs text-zinc-400">
              Consent-respecting visitor metrics alongside account registrations and sign-ins
            </p>
          </div>
          <div className="flex gap-1">
            {(["hourly", "daily", "weekly", "monthly", "yearly"] as const).map(
              (g) => (
                <Button
                  key={g}
                  size="sm"
                  variant={granularity === g ? "default" : "outline"}
                  onClick={() => setGranularity(g)}
                  className={
                    granularity === g
                      ? "bg-indigo-600 text-white h-7 text-xs capitalize"
                      : "border-zinc-700 bg-zinc-950 text-zinc-300 h-7 text-xs capitalize"
                  }
                >
                  {g}
                </Button>
              )
            )}
          </div>
        </div>

        <div className="h-64 w-full">
          {series.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="bucket" stroke="#71717a" fontSize={11} />
                <YAxis stroke="#71717a" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#09090b",
                    borderColor: "#27272a",
                    color: "#f4f4f5",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="visits"
                  name="Visits"
                  stroke="#6366f1"
                  fill="#6366f1"
                  fillOpacity={0.25}
                />
                <Area
                  type="monotone"
                  dataKey="registrations"
                  name="Registrations"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.2}
                />
                <Area
                  type="monotone"
                  dataKey="logins"
                  name="Logins"
                  stroke="#06b6d4"
                  fill="#06b6d4"
                  fillOpacity={0.15}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center rounded-lg border border-dashed border-zinc-800 text-xs text-zinc-500">
              No consented traffic or registration series yet for this window.
            </div>
          )}
        </div>
      </div>

      {/* Setup Checklist + Latest Enquiries + AI Unanswered */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Setup Checklist */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              System Setup Checklist
            </h2>
            <Link href={`/${portalSlug}/system-health`} className="text-xs text-indigo-400 hover:underline">
              Diagnostics
            </Link>
          </div>
          <div className="space-y-2">
            {(data?.setupChecklist ?? []).map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between rounded-lg bg-zinc-950/70 px-3 py-2 text-xs"
              >
                <span className="text-zinc-200">{item.label}</span>
                {item.ready ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 text-amber-400 shrink-0" />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Latest Enquiries */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Latest Enquiries</h2>
            <Link href={`/${portalSlug}/enquiries`} className="text-xs text-indigo-400 hover:underline">
              Open Inbox
            </Link>
          </div>
          <div className="space-y-2.5">
            {(data?.latestEnquiries ?? []).length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">
                No enquiries submitted yet.
              </p>
            ) : (
              (data?.latestEnquiries ?? []).map((enq) => (
                <Link
                  key={enq.id}
                  href={`/${portalSlug}/enquiries`}
                  className="block rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 hover:border-indigo-500/50 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-white truncate">
                      {enq.subject}
                    </span>
                    <Badge className="text-[10px] bg-zinc-800 text-zinc-300">
                      {enq.status}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                    {enq.name} ({enq.email})
                  </p>
                  <p className="text-[11px] text-zinc-500 line-clamp-1 mt-1">
                    {enq.message}
                  </p>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* AI Unanswered Questions */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-violet-400" />
              AI Unanswered Questions
            </h2>
            <Link href={`/${portalSlug}/ai-management`} className="text-xs text-indigo-400 hover:underline">
              AI KB
            </Link>
          </div>
          <div className="space-y-2.5">
            {(data?.unansweredQuestions ?? []).length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">
                All AI questions answered confidently so far.
              </p>
            ) : (
              (data?.unansweredQuestions ?? []).map((uq) => (
                <div
                  key={uq.id}
                  className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-100 line-clamp-2">
                      {uq.question}
                    </span>
                    <Badge className="text-[10px] bg-amber-500/20 text-amber-300 shrink-0">
                      {uq.status}
                    </Badge>
                  </div>
                  {uq.failure_reason ? (
                    <p className="text-[11px] text-amber-300/80 flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      {uq.failure_reason}
                    </p>
                  ) : null}
                  {uq.status !== "added_to_kb" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setKbTarget({ id: uq.id, question: uq.question });
                        setKbTitle(uq.question.slice(0, 120));
                      }}
                      className="h-6 text-[11px] border-indigo-500/40 text-indigo-300 bg-indigo-950/30"
                    >
                      Answer & Add to KB
                    </Button>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Promote Unanswered Question Modal */}
      {kbTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-zinc-900 p-5 space-y-4">
            <h3 className="text-base font-semibold text-white">
              Add Verified Answer to AI Knowledge Base
            </h3>
            <p className="text-xs text-zinc-400">
              Question: &ldquo;{kbTarget.question}&rdquo;
            </p>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">Knowledge Entry Title</Label>
                <Input
                  value={kbTitle}
                  onChange={(e) => setKbTitle(e.target.value)}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">Verified Answer (English)</Label>
                <Textarea
                  rows={4}
                  value={kbAnswerEn}
                  onChange={(e) => setKbAnswerEn(e.target.value)}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-300">Tamil Translation (Optional)</Label>
                <Textarea
                  rows={3}
                  value={kbAnswerTa}
                  onChange={(e) => setKbAnswerTa(e.target.value)}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setKbTarget(null)}
                className="border-zinc-700 text-zinc-300"
              >
                Cancel
              </Button>
              <Button
                onClick={() => void promoteToKb()}
                disabled={savingKb}
                className="bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                {savingKb ? "Saving..." : "Save to Knowledge Base"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

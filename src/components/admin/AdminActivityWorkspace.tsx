"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, RefreshCw, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ActivityPayload {
  activities: Array<{
    id: string;
    user_id: string;
    activity_type: string;
    entity_type: string | null;
    entity_id: string | null;
    summary: string;
    created_at: string;
  }>;
  totalActivities: number;
  recentLogins: Array<{
    id: string;
    email: string | null;
    auth_method: string;
    success: boolean;
    suspicious: boolean;
    created_at: string;
  }>;
  activeSessions: Array<{
    id: string;
    user_id: string;
    device_name: string | null;
    browser_name: string | null;
    ip: string | null;
    last_active_at: string;
  }>;
  apiRequests: Array<{
    id: string;
    method: string;
    path: string;
    status_code: number;
    duration_ms: number | null;
    actor_type: string;
    created_at: string;
  }>;
}

export function AdminActivityWorkspace() {
  const [userIdFilter, setUserIdFilter] = useState("");
  const [entityIdFilter, setEntityIdFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ActivityPayload | null>(null);

  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), limit: "40" });
    if (userIdFilter.trim()) p.set("userId", userIdFilter.trim());
    if (entityIdFilter.trim()) p.set("entityId", entityIdFilter.trim());
    if (typeFilter.trim()) p.set("activityType", typeFilter.trim());
    const res = await fetch(`/api/admin/activity?${p.toString()}`);
    if (res.ok) setData((await res.json()) as ActivityPayload);
  }, [entityIdFilter, page, typeFilter, userIdFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Activity className="h-6 w-6 text-emerald-400" />
            Real-Time Platform Activity Monitoring
          </h1>
          <p className="text-xs text-zinc-400">
            Paginated live stream across active sessions, logins, calendar/task mutations, API/agent calls & sync jobs
          </p>
        </div>
        <Button size="sm" onClick={() => void load()} className="bg-indigo-600 text-white">
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          Refresh Feed
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-2.5 top-2.5" />
          <Input
            value={userIdFilter}
            onChange={(e) => {
              setPage(1);
              setUserIdFilter(e.target.value);
            }}
            placeholder="Search User UUID..."
            className="pl-8 w-64 h-8 text-xs bg-zinc-900 border-zinc-700 text-white"
          />
        </div>
        <Input
          value={entityIdFilter}
          onChange={(e) => {
            setPage(1);
            setEntityIdFilter(e.target.value);
          }}
          placeholder="Search Event/Task UUID..."
          className="w-56 h-8 text-xs bg-zinc-900 border-zinc-700 text-white"
        />
        <Input
          value={typeFilter}
          onChange={(e) => {
            setPage(1);
            setTypeFilter(e.target.value);
          }}
          placeholder="Activity type..."
          className="w-44 h-8 text-xs bg-zinc-900 border-zinc-700 text-white"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              Event Timeline ({data?.totalActivities ?? 0})
            </h2>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="h-7 text-xs border-zinc-700">
                Prev
              </Button>
              <Button size="sm" variant="outline" onClick={() => setPage((p) => p + 1)} className="h-7 text-xs border-zinc-700">
                Next
              </Button>
            </div>
          </div>
          <div className="space-y-1.5 max-h-[520px] overflow-y-auto">
            {(data?.activities ?? []).map((a) => (
              <div key={a.id} className="rounded bg-zinc-950 p-2.5 text-xs flex justify-between gap-2">
                <div>
                  <span className="font-mono text-indigo-400 mr-2">{a.activity_type}</span>
                  <span className="text-zinc-200">{a.summary}</span>
                  <p className="text-[10px] text-zinc-500 font-mono mt-0.5">
                    User: {a.user_id} {a.entity_id ? `· Entity: ${a.entity_id}` : ""}
                  </p>
                </div>
                <span className="text-[11px] text-zinc-500 shrink-0">
                  {new Date(a.created_at).toLocaleTimeString()}
                </span>
              </div>
            ))}
            {(data?.activities ?? []).length === 0 ? (
              <p className="text-xs text-zinc-500 py-8 text-center">No activity events match.</p>
            ) : null}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 space-y-2">
            <h3 className="text-xs font-semibold text-white">
              Online User Sessions ({data?.activeSessions.length ?? 0})
            </h3>
            {(data?.activeSessions ?? []).slice(0, 8).map((s) => (
              <div key={s.id} className="rounded bg-zinc-950 p-2 text-[11px] text-zinc-300">
                <span className="font-mono text-emerald-400">{s.user_id.slice(0, 8)}…</span> · {s.browser_name ?? "Browser"}
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 space-y-2">
            <h3 className="text-xs font-semibold text-white">Recent API & Agent Calls</h3>
            {(data?.apiRequests ?? []).slice(0, 10).map((r) => (
              <div key={r.id} className="rounded bg-zinc-950 p-2 text-[11px] flex justify-between">
                <span className="text-zinc-200 font-mono truncate">
                  {r.method} {r.path}
                </span>
                <Badge className="text-[10px] bg-zinc-800 text-zinc-300">
                  {r.status_code}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

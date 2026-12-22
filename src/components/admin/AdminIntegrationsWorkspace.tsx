"use client";

import { useCallback, useEffect, useState } from "react";
import { Plug, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface HealthIntegrations {
  checks: Record<string, { status: string; detail: string }>;
  externalConnections: Array<{
    id: string;
    provider: string;
    account_email: string;
    status: string;
    last_sync_at: string | null;
    last_error: string | null;
  }>;
  recentSyncJobs: Array<{
    id: string;
    connection_id: string;
    status: string;
    pulled_count: number;
    pushed_count: number;
    error_message: string | null;
    created_at: string;
  }>;
}

export function AdminIntegrationsWorkspace() {
  const [data, setData] = useState<HealthIntegrations | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/system-health");
    if (res.ok) setData((await res.json()) as HealthIntegrations);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Plug className="h-6 w-6 text-indigo-400" />
            Platform Integrations & Calendar Sync Monitor
          </h1>
          <p className="text-xs text-zinc-400">
            Status of Google Calendar, Microsoft Outlook Calendar, Email, Push, Telegram, WhatsApp, MCP & sync jobs (secrets never exposed)
          </p>
        </div>
        <Button size="sm" onClick={() => void load()} className="bg-indigo-600 text-white">
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(data?.checks ?? {}).map(([k, v]) => (
          <div key={k} className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-zinc-300">{k}</span>
              <Badge
                className={
                  v.status === "healthy"
                    ? "bg-emerald-500/20 text-emerald-300 text-[10px]"
                    : "bg-amber-500/20 text-amber-300 text-[10px]"
                }
              >
                {v.status}
              </Badge>
            </div>
            <p className="text-[11px] text-zinc-400">{v.detail}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">
            Connected Google & Outlook Calendars ({data?.externalConnections.length ?? 0})
          </h2>
          {(data?.externalConnections ?? []).length === 0 ? (
            <p className="text-xs text-zinc-500 py-4 text-center">
              No external calendar connections yet.
            </p>
          ) : (
            (data?.externalConnections ?? []).map((c) => (
              <div key={c.id} className="rounded bg-zinc-950 p-3 text-xs flex justify-between">
                <div>
                  <p className="font-medium text-white">{c.provider} — {c.account_email}</p>
                  <p className="text-[11px] text-zinc-500">
                    Last sync: {c.last_sync_at ? new Date(c.last_sync_at).toLocaleString() : "Never"}
                  </p>
                </div>
                <Badge className="bg-zinc-800 text-zinc-300">{c.status}</Badge>
              </div>
            ))
          )}
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">Recent Synchronization Jobs</h2>
          {(data?.recentSyncJobs ?? []).length === 0 ? (
            <p className="text-xs text-zinc-500 py-4 text-center">No sync jobs executed yet.</p>
          ) : (
            (data?.recentSyncJobs ?? []).map((j) => (
              <div key={j.id} className="rounded bg-zinc-950 p-3 text-xs flex justify-between">
                <div>
                  <p className="text-zinc-200">Pulled {j.pulled_count} · Pushed {j.pushed_count}</p>
                  {j.error_message ? <p className="text-red-400 text-[11px]">{j.error_message}</p> : null}
                </div>
                <Badge className="bg-zinc-800 text-zinc-300">{j.status}</Badge>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

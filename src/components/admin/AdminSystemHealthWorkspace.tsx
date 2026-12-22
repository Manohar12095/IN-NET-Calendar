"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Database, HeartPulse, RefreshCw, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface SystemHealthPayload {
  overallStatus: string;
  checks: Record<string, { status: string; detail: string }>;
  globalCalendarVersion: number;
  tableDiagnostics: Array<{
    table: string;
    exists: boolean;
    rowCount: number | null;
    error: string | null;
  }>;
  migrationsChecklist: Array<{ id: string; label: string; applied: boolean }>;
}

export function AdminSystemHealthWorkspace({
  initialView,
}: {
  initialView: "health" | "database";
}) {
  const [data, setData] = useState<SystemHealthPayload | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/system-health");
    if (res.ok) setData((await res.json()) as SystemHealthPayload);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function runAction(
    action: "flush_cache" | "bump_global_calendar_version" | "record_health_snapshot"
  ) {
    const res = await fetch("/api/admin/system-health", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const json = (await res.json().catch(() => null)) as {
      message?: string;
      globalCalendarVersion?: number;
    } | null;
    setNotice(
      json?.message ||
        (json?.globalCalendarVersion
          ? `Global calendar rebuilt to v${json.globalCalendarVersion}`
          : "Health snapshot recorded.")
    );
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            {initialView === "database" ? (
              <Database className="h-6 w-6 text-indigo-400" />
            ) : (
              <HeartPulse className="h-6 w-6 text-emerald-400" />
            )}
            {initialView === "database"
              ? "Supabase Database & Migration Diagnostics"
              : "System Health & Cache Control"}
          </h1>
          <p className="text-xs text-zinc-400">
            Live connectivity, table record counts, migration verification (0001–0011), cache clearing & global calendar rebuild
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => void runAction("flush_cache")} className="border-zinc-700 text-zinc-200">
            Clear App Caches
          </Button>
          <Button size="sm" variant="outline" onClick={() => void runAction("bump_global_calendar_version")} className="border-indigo-500/40 text-indigo-300">
            Propagate Calendar v{(data?.globalCalendarVersion ?? 1) + 1}
          </Button>
          <Button size="sm" onClick={() => void load()} className="bg-indigo-600 text-white">
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {notice ? (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-2 text-xs text-emerald-200">
          {notice}
        </div>
      ) : null}

      {/* Migrations & Sync Checklist */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
        <h2 className="text-sm font-semibold text-white">
          Supabase Migration & Sync Verification Checklist
        </h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.migrationsChecklist ?? []).map((m) => (
            <div key={m.id} className="rounded-lg bg-zinc-950 p-3 text-xs flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-indigo-300">{m.id}</p>
                <p className="text-zinc-300 mt-0.5">{m.label}</p>
              </div>
              {m.applied ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 text-red-400 shrink-0" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Live Services */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(data?.checks ?? {}).map(([k, v]) => (
          <div key={k} className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-zinc-300">{k}</span>
              <Badge
                className={
                  v.status === "healthy"
                    ? "bg-emerald-500/20 text-emerald-300 text-[10px]"
                    : v.status === "degraded"
                      ? "bg-amber-500/20 text-amber-300 text-[10px]"
                      : "bg-red-500/20 text-red-300 text-[10px]"
                }
              >
                {v.status}
              </Badge>
            </div>
            <p className="text-[11px] text-zinc-400">{v.detail}</p>
          </div>
        ))}
      </div>

      {/* Database Tables & Counts */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
        <h2 className="text-sm font-semibold text-white">
          Schema Tables & Live Row Counts ({data?.tableDiagnostics.length ?? 0})
        </h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {(data?.tableDiagnostics ?? []).map((t) => (
            <div key={t.table} className="rounded bg-zinc-950 p-2.5 text-xs flex items-center justify-between">
              <span className="font-mono text-zinc-200 truncate">{t.table}</span>
              {t.exists ? (
                <span className="font-mono text-emerald-400">{t.rowCount}</span>
              ) : (
                <span className="text-[10px] text-red-400">missing</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

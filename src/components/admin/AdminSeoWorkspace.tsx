"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Play, SearchCheck, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface SeoCheck {
  key: string;
  label: string;
  status: "pass" | "warn" | "fail";
  detail: string;
}

interface SeoOverview {
  overallScore: number;
  checklist: SeoCheck[];
  duplicateTitles: Array<{ title: string; count: number }>;
  missingFocusKeywordCount: number;
  recentRuns: Array<{
    id: string;
    target_path: string;
    score: number;
    checks: SeoCheck[];
    created_at: string;
  }>;
}

export function AdminSeoWorkspace() {
  const [data, setData] = useState<SeoOverview | null>(null);
  const [targetPath, setTargetPath] = useState("/");
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/seo");
    if (res.ok) setData((await res.json()) as SeoOverview);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function runPageAudit() {
    if (!targetPath.startsWith("/")) return;
    setRunning(true);
    try {
      await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target_path: targetPath }),
      });
      await load();
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <SearchCheck className="h-6 w-6 text-indigo-400" />
            SEO Centre (Staff-Only Auditor)
          </h1>
          <p className="text-xs text-zinc-400">
            Internal SEO readiness score, duplicate title detector, sitemap/robots verification, and live on-page DOM checker
          </p>
        </div>
        <div className="rounded-xl border border-indigo-500/40 bg-indigo-950/30 px-4 py-2 text-right">
          <p className="text-[10px] uppercase tracking-wider text-indigo-300">
            Overall SEO Score
          </p>
          <p className="text-2xl font-bold text-white">{data?.overallScore ?? 0} / 100</p>
        </div>
      </div>

      {/* Staff On-Page Checker */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
        <h2 className="text-sm font-semibold text-white">
          Staff-Only On-Page SEO Checker
        </h2>
        <div className="flex flex-wrap gap-2">
          <Input
            value={targetPath}
            onChange={(e) => setTargetPath(e.target.value)}
            placeholder="/ or /blog or /faq or /contact"
            className="max-w-md bg-zinc-950 border-zinc-700 text-white"
          />
          <Button
            onClick={() => void runPageAudit()}
            disabled={running}
            className="bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            <Play className="mr-1.5 h-3.5 w-3.5" />
            {running ? "Scanning Page..." : "Run On-Page Audit"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Global Checklist */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">
            Site-Wide SEO & Indexing Audit
          </h2>
          <div className="space-y-2">
            {(data?.checklist ?? []).map((item) => (
              <div
                key={item.key}
                className="flex items-start justify-between gap-3 rounded-lg bg-zinc-950 p-3 text-xs"
              >
                <div>
                  <p className="font-medium text-white">{item.label}</p>
                  <p className="text-zinc-400 mt-0.5">{item.detail}</p>
                </div>
                {item.status === "pass" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                ) : item.status === "warn" ? (
                  <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-400 shrink-0" />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Recent On-Page Runs */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">
            Recent Page Audit History
          </h2>
          <div className="space-y-3 max-h-[500px] overflow-y-auto">
            {(data?.recentRuns ?? []).map((run) => (
              <div key={run.id} className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-indigo-300">
                    {run.target_path}
                  </span>
                  <Badge className="bg-emerald-500/20 text-emerald-300 text-xs">
                    {run.score} / 100
                  </Badge>
                </div>
                <div className="grid gap-1 sm:grid-cols-2">
                  {(run.checks ?? []).map((c) => (
                    <div key={c.key} className="text-[11px] flex items-center gap-1.5 text-zinc-400">
                      <span
                        className={
                          c.status === "pass"
                            ? "text-emerald-400"
                            : c.status === "warn"
                              ? "text-amber-400"
                              : "text-red-400"
                        }
                      >
                        ●
                      </span>
                      <span className="truncate">{c.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {(data?.recentRuns ?? []).length === 0 ? (
              <p className="text-xs text-zinc-500 py-6 text-center">
                Run your first on-page audit above.
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

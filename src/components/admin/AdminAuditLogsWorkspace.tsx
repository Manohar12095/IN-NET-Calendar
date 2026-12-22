"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, ScrollText, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface AuditPayload {
  logs: Array<{
    id: string;
    admin_login_id: string;
    action: string;
    module: string;
    target_type: string | null;
    target_id: string | null;
    reason: string | null;
    ip: string | null;
    created_at: string;
  }>;
  supportAccessLogs: Array<{
    id: string;
    target_user_id: string;
    scope: string;
    reason_code: string;
    created_at: string;
  }>;
}

export function AdminAuditLogsWorkspace() {
  const [search, setSearch] = useState("");
  const [mod, setMod] = useState("");
  const [data, setData] = useState<AuditPayload | null>(null);

  const load = useCallback(async () => {
    const p = new URLSearchParams();
    if (search.trim()) p.set("q", search.trim());
    if (mod.trim()) p.set("module", mod.trim());
    const res = await fetch(`/api/admin/audit-logs?${p.toString()}`);
    if (res.ok) setData((await res.json()) as AuditPayload);
  }, [mod, search]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <ScrollText className="h-6 w-6 text-indigo-400" />
            Append-Only Administrative Audit Trail
          </h1>
          <p className="text-xs text-zinc-400">
            Immutable record of all privileged changes, global calendar updates, RBAC edits & reason-coded user support inspections
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="border-zinc-700 text-zinc-200"
          onClick={() => window.location.assign("/api/admin/audit-logs?format=csv")}
        >
          <Download className="mr-1.5 h-3.5 w-3.5" />
          Export Audit CSV
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-zinc-500 absolute left-3 top-2.5" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search admin login, action, target..." className="pl-9 bg-zinc-900 border-zinc-700 text-white" />
        </div>
        <Input value={mod} onChange={(e) => setMod(e.target.value)} placeholder="Filter module..." className="w-44 bg-zinc-900 border-zinc-700 text-white" />
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-zinc-800 text-zinc-400">
            <tr>
              <th className="p-3">Time</th>
              <th className="p-3">Admin</th>
              <th className="p-3">Module</th>
              <th className="p-3">Action & Target</th>
              <th className="p-3">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {(data?.logs ?? []).map((l) => (
              <tr key={l.id}>
                <td className="p-3 text-zinc-400">{new Date(l.created_at).toLocaleString()}</td>
                <td className="p-3 text-white font-medium">{l.admin_login_id}</td>
                <td className="p-3"><Badge className="bg-zinc-800 text-zinc-300 text-[10px]">{l.module}</Badge></td>
                <td className="p-3 font-mono text-indigo-300">{l.action} {l.target_id ? `(${l.target_id.slice(0, 12)})` : ""}</td>
                <td className="p-3 text-zinc-400">{l.reason ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

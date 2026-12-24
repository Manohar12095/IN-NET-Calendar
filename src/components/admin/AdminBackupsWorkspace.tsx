"use client";

import { useCallback, useEffect, useState } from "react";
import { ArchiveRestore, CheckCircle2, Download, Plus, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface BackupRow {
  id: string;
  label: string;
  backup_type: string;
  status: string;
  table_counts: Record<string, number>;
  size_bytes: number;
  checksum_sha256: string;
  verified_at: string | null;
  restored_at: string | null;
  created_at: string;
}

export function AdminBackupsWorkspace() {
  const [backups, setBackups] = useState<BackupRow[]>([]);
  const [label, setLabel] = useState("");
  const [restoreTarget, setRestoreTarget] = useState<BackupRow | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/backups");
    if (res.ok) {
      const json = (await res.json()) as { backups: BackupRow[] };
      setBackups(json.backups ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createSnapshot() {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", label: label.trim() || undefined }),
      });
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setNotice(json?.error ? `Snapshot failed: ${json.error}` : "Snapshot creation failed. Please try again.");
        return;
      }
      setLabel("");
      setNotice("Verified database snapshot created cleanly.");
      await load();
    } catch {
      setNotice("Snapshot creation failed due to a network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function verifySnapshot(id: string) {
    try {
      const res = await fetch("/api/admin/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", id }),
      });
      const json = (await res.json().catch(() => null)) as {
        verified?: boolean;
        tablesPresent?: number;
        error?: string;
        reason?: string;
      } | null;
      if (!res.ok) {
        setNotice(json?.error ?? "Backup verification failed.");
      } else {
        setNotice(
          json?.verified
            ? `Backup integrity verified (${json.tablesPresent} tables present).`
            : `Backup verification failed${json?.reason ? `: ${json.reason}` : "."}`
        );
      }
      await load();
    } catch {
      setNotice("Backup verification failed due to a network error. Please try again.");
    }
  }

  async function runRestore(dryRun: boolean) {
    if (!restoreTarget) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "restore",
          id: restoreTarget.id,
          confirmation,
          dryRun,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        dryRun?: boolean;
        willRestoreCounts?: Record<string, number>;
        restored?: boolean;
        error?: string;
      } | null;
      if (!res.ok) {
        setNotice(json?.error ?? "Restore rejected");
        return;
      }
      if (json?.dryRun) {
        setNotice(
          `Dry-run succeeded! Ready to restore ${Object.values(json.willRestoreCounts ?? {}).reduce((a, b) => a + b, 0)} records.`
        );
      } else {
        setRestoreTarget(null);
        setConfirmation("");
        setNotice("Snapshot restored safely via additive upsert.");
        await load();
      }
    } catch {
      setNotice("Restore request failed due to a network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <ArchiveRestore className="h-6 w-6 text-indigo-400" />
          Backup & Safe Restore Centre
        </h1>
        <p className="text-xs text-zinc-400">
          Generate SHA-256 verified JSON database snapshots, verify backups, download archives, or perform Superadmin-confirmed dry-run / additive restores
        </p>
      </div>

      {notice ? (
        <div className="rounded-lg border border-indigo-500/40 bg-indigo-950/30 px-4 py-2 text-xs text-indigo-200">
          {notice}
        </div>
      ) : null}

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 flex flex-wrap gap-3 items-center">
        <Input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Optional snapshot label (e.g. Pre-Encyclopedia-V3)"
          className="max-w-sm bg-zinc-950 border-zinc-700 text-white"
        />
        <Button onClick={() => void createSnapshot()} disabled={busy} className="bg-indigo-600 text-white">
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          {busy ? "Creating Snapshot..." : "Create Database Snapshot"}
        </Button>
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-zinc-800 text-zinc-400">
            <tr>
              <th className="p-3">Snapshot Label</th>
              <th className="p-3">Size & Checksum</th>
              <th className="p-3">Status</th>
              <th className="p-3">Created</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {backups.map((b) => (
              <tr key={b.id}>
                <td className="p-3 font-medium text-white">{b.label}</td>
                <td className="p-3 text-zinc-400 font-mono text-[11px]">
                  {Math.round(b.size_bytes / 1024)} KB · {b.checksum_sha256.slice(0, 12)}…
                </td>
                <td className="p-3">
                  <Badge className="bg-emerald-500/20 text-emerald-300 text-[10px]">
                    {b.status}
                  </Badge>
                </td>
                <td className="p-3 text-zinc-400">{new Date(b.created_at).toLocaleString()}</td>
                <td className="p-3 text-right space-x-1.5">
                  <Button size="sm" variant="outline" onClick={() => void verifySnapshot(b.id)} className="h-7 text-[11px] border-zinc-700">
                    <CheckCircle2 className="mr-1 h-3 w-3 text-emerald-400" /> Verify
                  </Button>
                  <a href={`/api/admin/backups/${b.id}/download`}>
                    <Button size="sm" variant="outline" className="h-7 text-[11px] border-zinc-700">
                      <Download className="mr-1 h-3 w-3" /> JSON
                    </Button>
                  </a>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setRestoreTarget(b)}
                    className="h-7 text-[11px] border-amber-500/40 text-amber-300"
                  >
                    Restore
                  </Button>
                </td>
              </tr>
            ))}
            {backups.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-zinc-500">
                  No snapshots recorded yet. Create your first snapshot above.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {restoreTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-xl border border-amber-500/40 bg-zinc-900 p-5 space-y-4">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-amber-400" />
              Superadmin Restore Confirmation
            </h3>
            <p className="text-xs text-zinc-300">
              Restoring snapshot <strong>{restoreTarget.label}</strong> performs safe additive upserts without deleting existing personal user data. Type <code className="text-amber-300">RESTORE CONFIRM</code> below.
            </p>
            <Input
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              placeholder="RESTORE CONFIRM"
              className="bg-zinc-950 border-zinc-700 text-white"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRestoreTarget(null)} className="border-zinc-700 text-zinc-300">
                Cancel
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => void runRestore(true)} className="border-indigo-500/40 text-indigo-300">
                Test Dry-Run
              </Button>
              <Button disabled={busy || confirmation !== "RESTORE CONFIRM"} onClick={() => void runRestore(false)} className="bg-amber-600 text-white">
                Execute Restore
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

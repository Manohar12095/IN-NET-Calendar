"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound, Plus } from "lucide-react";
import type { AdminRoleType } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface RolesPayload {
  adminUsers: Array<{
    id: string;
    login_id: string;
    display_name: string;
    email: string | null;
    role: AdminRoleType;
    is_active: boolean;
    mfa_enabled: boolean;
    last_login_at: string | null;
  }>;
  roles: Array<{ role: AdminRoleType; label: string; description: string }>;
  allPermissionKeys: string[];
  rolePermissions: Array<{ role: AdminRoleType; permission_key: string }>;
  sidebarItems: Array<{ id: string; order: number; label: string }>;
  sidebarConfig: { hiddenItems: string[]; roleOverrides: Record<string, string[]> };
}

export function AdminRolesWorkspace() {
  const [data, setData] = useState<RolesPayload | null>(null);
  const [form, setForm] = useState({
    login_id: "",
    password: "",
    display_name: "",
    email: "",
    role: "editor" as AdminRoleType,
  });
  const [hiddenItems, setHiddenItems] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/roles");
    if (res.ok) {
      const json = (await res.json()) as RolesPayload;
      setData(json);
      setHiddenItems(json.sidebarConfig.hiddenItems ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createAdmin() {
    if (!form.login_id.trim() || !form.password || !form.display_name.trim()) return;
    const res = await fetch("/api/admin/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        email: form.email.trim() || null,
      }),
    });
    const json = (await res.json().catch(() => null)) as { error?: string } | null;
    if (!res.ok) {
      setNotice(json?.error ?? "Failed to create admin user");
      return;
    }
    setForm({ login_id: "", password: "", display_name: "", email: "", role: "editor" });
    setNotice("Created administrator account cleanly.");
    await load();
  }

  async function togglePermission(role: "viewer" | "editor" | "admin", perm: string) {
    if (!data) return;
    const current = data.rolePermissions
      .filter((rp) => rp.role === role)
      .map((rp) => rp.permission_key);
    const next = current.includes(perm)
      ? current.filter((p) => p !== perm)
      : [...current, perm];

    await fetch("/api/admin/roles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_role_permissions",
        role,
        permission_keys: next,
      }),
    });
    await load();
  }

  async function saveSidebarConfig() {
    await fetch("/api/admin/roles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_sidebar_config",
        hiddenItems,
        roleOverrides: data?.sidebarConfig.roleOverrides ?? {},
      }),
    });
    setNotice("Updated sidebar visibility configuration.");
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <KeyRound className="h-6 w-6 text-indigo-400" />
          Admin Access, 4-Tier RBAC & Sidebar Governance
        </h1>
        <p className="text-xs text-zinc-400">
          Manage Viewer, Editor, Admin, and Superadmin accounts, granular permission matrices, and sidebar visibility
        </p>
      </div>

      {notice ? (
        <div className="rounded-lg border border-indigo-500/40 bg-indigo-950/30 px-4 py-2 text-xs text-indigo-200">
          {notice}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Create Admin User */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">Create Administrator Account</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input placeholder="Login ID" value={form.login_id} onChange={(e) => setForm({ ...form, login_id: e.target.value })} className="bg-zinc-950 border-zinc-700 text-white" />
            <Input type="password" placeholder="Initial Password (min 8)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="bg-zinc-950 border-zinc-700 text-white" />
            <Input placeholder="Display Name" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} className="bg-zinc-950 border-zinc-700 text-white" />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as AdminRoleType })} className="h-9 rounded border border-zinc-700 bg-zinc-950 px-2 text-xs text-white">
              <option value="viewer">Viewer</option>
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
              <option value="superadmin">Superadmin</option>
            </select>
          </div>
          <Button size="sm" onClick={() => void createAdmin()} className="bg-indigo-600 text-white">
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Administrator
          </Button>
        </div>

        {/* Admin Accounts List */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-2">
          <h2 className="text-sm font-semibold text-white">Administrator Accounts</h2>
          {(data?.adminUsers ?? []).map((u) => (
            <div key={u.id} className="rounded bg-zinc-950 p-3 text-xs flex items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-white">{u.display_name} ({u.login_id})</p>
                <p className="text-[11px] text-zinc-500">Role: {u.role} · MFA: {u.mfa_enabled ? "On" : "Off"}</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  await fetch("/api/admin/roles", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ id: u.id, is_active: !u.is_active }),
                  });
                  await load();
                }}
                className="h-7 text-[11px] border-zinc-700"
              >
                <Badge className={u.is_active ? "bg-emerald-500/20 text-emerald-300" : "bg-zinc-800 text-zinc-400"}>
                  {u.is_active ? "Active" : "Disabled"}
                </Badge>
              </Button>
            </div>
          ))}
        </div>
      </div>

      {/* Role Permission Matrix */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3 overflow-x-auto">
        <h2 className="text-sm font-semibold text-white">Granular RBAC Permission Matrix (Superadmin has all permissions)</h2>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-zinc-800 text-zinc-400">
            <tr>
              <th className="p-2">Permission Key</th>
              <th className="p-2 text-center">Viewer</th>
              <th className="p-2 text-center">Editor</th>
              <th className="p-2 text-center">Admin</th>
              <th className="p-2 text-center">Superadmin</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/60">
            {(data?.allPermissionKeys ?? []).map((perm) => (
              <tr key={perm}>
                <td className="p-2 font-mono text-zinc-200">{perm}</td>
                {(["viewer", "editor", "admin"] as const).map((r) => {
                  const has = data?.rolePermissions.some(
                    (rp) => rp.role === r && rp.permission_key === perm
                  );
                  return (
                    <td key={r} className="p-2 text-center">
                      <input
                        type="checkbox"
                        checked={Boolean(has)}
                        onChange={() => void togglePermission(r, perm)}
                      />
                    </td>
                  );
                })}
                <td className="p-2 text-center text-emerald-400">✓</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Sidebar Visibility Controls */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
        <h2 className="text-sm font-semibold text-white">Global Sidebar Visibility (Non-Superadmin)</h2>
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4 text-xs text-zinc-300">
          {(data?.sidebarItems ?? []).map((item) => (
            <Label key={item.id} className="flex items-center gap-2 font-normal">
              <input
                type="checkbox"
                checked={!hiddenItems.includes(item.id)}
                onChange={(e) =>
                  setHiddenItems((prev) =>
                    e.target.checked
                      ? prev.filter((id) => id !== item.id)
                      : [...prev, item.id]
                  )
                }
              />
              <span>{item.order}. {item.label}</span>
            </Label>
          ))}
        </div>
        <Button size="sm" onClick={() => void saveSidebarConfig()} className="bg-indigo-600 text-white">
          Save Sidebar Visibility
        </Button>
      </div>
    </div>
  );
}

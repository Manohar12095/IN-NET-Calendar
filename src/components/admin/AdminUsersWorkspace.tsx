"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Eye,
  KeyRound,
  Search,
  ShieldBan,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface UserSummary {
  id: string;
  name: string | null;
  username: string | null;
  email: string | null;
  email_verified: boolean;
  auth_providers: string[];
  account_status: "active" | "suspended" | "pending_deletion";
  country_code: string | null;
  state_code: string | null;
  district_name: string | null;
  city_name: string | null;
  timezone: string;
  language: string;
  last_login_at: string | null;
  last_active_at: string | null;
  created_at: string;
}

interface UserDetailsPayload {
  profile: Record<string, unknown>;
  auth: {
    email: string | null;
    emailVerified: boolean;
    providers: string[];
    lastSignInAt: string | null;
    termsAcceptance?: {
      accepted: boolean;
      acceptedAt: string | null;
      termsVersion: string | null;
      privacyVersion: string | null;
    };
  };
  fieldProvenance: Record<string, string>;
  location: {
    preferences: Record<string, unknown> | null;
    history: Array<Record<string, unknown>>;
    savedLocations: Array<Record<string, unknown>>;
  };
  counts: { personalEvents: number; tasks: number; reminders: number };
  integrations: {
    externalCalendars: Array<{ provider: string; account_email: string; status: string }>;
    messagingHub: Array<{ id: string; connected: boolean }>;
  };
  activity: Array<{
    id: string;
    activity_type: string;
    summary: string;
    device_label: string | null;
    ip: string | null;
    created_at: string;
  }>;
  loginHistory: Array<{
    id: string;
    auth_method: string;
    success: boolean;
    suspicious: boolean;
    ip: string | null;
    created_at: string;
  }>;
  deviceSessions: Array<{
    id: string;
    device_name: string | null;
    browser_name: string | null;
    os_name: string | null;
    ip: string | null;
    last_active_at: string;
    revoked_at: string | null;
  }>;
  consents: Array<{
    id: string;
    consent_type: string;
    granted: boolean;
    created_at: string;
  }>;
}

export function AdminUsersWorkspace({ initialDetailView }: { initialDetailView?: boolean }) {
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [details, setDetails] = useState<UserDetailsPayload | null>(null);
  const [actType, setActType] = useState("");
  const [actDevice, setActDevice] = useState("");
  const [supportReason, setSupportReason] = useState("");
  const [supportScope, setSupportScope] = useState<
    "calendar_events" | "tasks" | "ai_conversations" | "profile_diagnostics"
  >("profile_diagnostics");
  const [supportRecords, setSupportRecords] = useState<unknown[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    const p = new URLSearchParams();
    if (search.trim()) p.set("q", search.trim());
    if (statusFilter !== "all") p.set("status", statusFilter);
    const res = await fetch(`/api/admin/users?${p.toString()}`);
    if (res.ok) {
      const json = (await res.json()) as { users: UserSummary[] };
      setUsers(json.users ?? []);
      if (initialDetailView && !selectedUserId && json.users?.length > 0) {
        setSelectedUserId(json.users[0]!.id);
      }
    }
  }, [initialDetailView, search, selectedUserId, statusFilter]);

  const loadDetails = useCallback(async (uid: string) => {
    const p = new URLSearchParams();
    if (actType.trim()) p.set("activityType", actType.trim());
    if (actDevice.trim()) p.set("device", actDevice.trim());
    const res = await fetch(`/api/admin/users/${uid}?${p.toString()}`);
    if (res.ok) setDetails((await res.json()) as UserDetailsPayload);
  }, [actDevice, actType]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (selectedUserId) void loadDetails(selectedUserId);
  }, [loadDetails, selectedUserId]);

  async function toggleSuspend(uid: string, suspend: boolean) {
    const reason = suspend
      ? window.prompt("Enter suspension reason:", "Policy or security review")
      : "Restored by administrator";
    if (!reason) return;
    await fetch(`/api/admin/users/${uid}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: suspend ? "suspend" : "restore",
        reason,
      }),
    });
    setNotice(suspend ? "Account suspended." : "Account restored.");
    await Promise.all([loadUsers(), loadDetails(uid)]);
  }

  async function revokeUserSession(uid: string, sessionId?: string) {
    await fetch(`/api/admin/users/${uid}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revoke_sessions", sessionId }),
    });
    setNotice("Session(s) revoked cleanly.");
    await loadDetails(uid);
  }

  async function runSupportInspect() {
    if (!selectedUserId || supportReason.trim().length < 6) {
      setNotice("Enter an explicit support reason code (min 6 chars). All access is audited.");
      return;
    }
    const res = await fetch(`/api/admin/users/${selectedUserId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "support_inspect",
        scope: supportScope,
        reason_code: supportReason.trim(),
      }),
    });
    const json = (await res.json().catch(() => null)) as {
      records?: unknown[];
      error?: string;
    } | null;
    if (!res.ok) {
      setNotice(json?.error ?? "Support inspection failed");
    } else {
      setSupportRecords(json?.records ?? []);
      setNotice("Audited support inspection recorded in admin_support_access_logs.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <UserCheck className="h-6 w-6 text-indigo-400" />
            {initialDetailView ? "User Details & Provenance Inspector" : `User Management (${users.length})`}
          </h1>
          <p className="text-xs text-zinc-400">
            Account controls, field provenance (user-provided vs system-inferred), location history, consents, sessions & audited support tools
          </p>
        </div>
      </div>

      {notice ? (
        <div className="rounded-lg border border-indigo-500/40 bg-indigo-950/30 px-4 py-2 text-xs text-indigo-200">
          {notice}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="h-4 w-4 text-zinc-500 absolute left-3 top-2.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, username, district, city..."
            className="pl-9 bg-zinc-900 border-zinc-700 text-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded border border-zinc-700 bg-zinc-900 px-3 text-xs text-white"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        {/* Users List */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 divide-y divide-zinc-800 max-h-[700px] overflow-y-auto">
          {users.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => {
                setSelectedUserId(u.id);
                setSupportRecords(null);
              }}
              className={`w-full text-left p-3.5 hover:bg-zinc-950/60 transition ${
                selectedUserId === u.id ? "bg-indigo-950/30 border-l-2 border-indigo-500" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white truncate">
                  {u.name || "Unnamed User"}
                </span>
                <Badge
                  className={
                    u.account_status === "active"
                      ? "bg-emerald-500/20 text-emerald-300 text-[10px]"
                      : "bg-red-500/20 text-red-300 text-[10px]"
                  }
                >
                  {u.account_status}
                </Badge>
              </div>
              <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                {u.email ?? u.id}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">
                {[u.country_code, u.district_name, u.timezone]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </button>
          ))}
        </div>

        {/* Full User Details Panel */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5">
          {details && selectedUserId ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    {String(details.profile.name || "User Account")}
                  </h2>
                  <p className="text-xs text-zinc-400 font-mono">{selectedUserId}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <Badge className="bg-zinc-800 text-zinc-200 text-[10px]">
                      {details.auth.email ?? "No email"}
                    </Badge>
                    <Badge className="bg-indigo-500/20 text-indigo-300 text-[10px]">
                      {details.auth.emailVerified ? "Email Verified" : "Unverified"}
                    </Badge>
                    <Badge className="bg-zinc-800 text-zinc-300 text-[10px]">
                      Providers: {details.auth.providers.join(", ")}
                    </Badge>
                    <Badge className="bg-zinc-800 text-zinc-300 text-[10px]">
                      Plan: Free
                    </Badge>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void revokeUserSession(selectedUserId)}
                    className="h-8 text-xs border-zinc-700 text-zinc-200"
                  >
                    <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                    Revoke Sessions
                  </Button>
                  {details.profile.account_status === "active" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void toggleSuspend(selectedUserId, true)}
                      className="h-8 text-xs border-red-500/40 text-red-300"
                    >
                      <ShieldBan className="mr-1.5 h-3.5 w-3.5" />
                      Suspend
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void toggleSuspend(selectedUserId, false)}
                      className="h-8 text-xs border-emerald-500/40 text-emerald-300"
                    >
                      <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                      Restore
                    </Button>
                  )}
                </div>
              </div>

              {/* Counts & Provenance */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg bg-zinc-950 p-3 text-xs">
                  <span className="text-zinc-400">Personal Events</span>
                  <p className="text-lg font-bold text-white">{details.counts.personalEvents}</p>
                </div>
                <div className="rounded-lg bg-zinc-950 p-3 text-xs">
                  <span className="text-zinc-400">Tasks</span>
                  <p className="text-lg font-bold text-white">{details.counts.tasks}</p>
                </div>
                <div className="rounded-lg bg-zinc-950 p-3 text-xs">
                  <span className="text-zinc-400">Reminders</span>
                  <p className="text-lg font-bold text-white">{details.counts.reminders}</p>
                </div>
              </div>

              {/* Policy acceptance */}
              <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-zinc-300">
                    Plan &amp; Policy Acceptance
                  </h3>
                  <span className="text-[11px] text-zinc-500">
                    Free plan — no payment required
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400">
                  Terms acceptance:{" "}
                  {details.auth.termsAcceptance?.accepted ? (
                    <span className="text-emerald-300">
                      Accepted{" "}
                      {details.auth.termsAcceptance.acceptedAt
                        ? new Date(details.auth.termsAcceptance.acceptedAt).toLocaleString()
                        : ""}{" "}
                      (version {details.auth.termsAcceptance.termsVersion ?? "unknown"})
                    </span>
                  ) : (
                    <span className="text-zinc-500">
                      Not recorded (older account or OAuth signup)
                    </span>
                  )}
                </p>
              </div>

              {/* Provenance Matrix */}
              <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4 space-y-2">
                <h3 className="text-xs font-semibold text-zinc-300">
                  Data Collection & Field Provenance
                </h3>
                <div className="grid gap-2 sm:grid-cols-2 text-xs">
                  {Object.entries(details.fieldProvenance).map(([field, source]) => (
                    <div key={field} className="flex items-center justify-between py-1 border-b border-zinc-900">
                      <span className="text-zinc-400 font-mono">{field}</span>
                      <Badge className="text-[10px] bg-zinc-800 text-zinc-300">
                        {source}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>

              {/* Activity Timeline Filterable */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Individual Activity Timeline
                  </h3>
                  <div className="flex gap-2">
                    <Input
                      value={actType}
                      onChange={(e) => setActType(e.target.value)}
                      placeholder="Filter type..."
                      className="h-7 w-32 text-xs bg-zinc-950 border-zinc-700 text-white"
                    />
                    <Input
                      value={actDevice}
                      onChange={(e) => setActDevice(e.target.value)}
                      placeholder="Device..."
                      className="h-7 w-28 text-xs bg-zinc-950 border-zinc-700 text-white"
                    />
                  </div>
                </div>
                <div className="max-h-48 overflow-y-auto space-y-1.5">
                  {details.activity.length === 0 ? (
                    <p className="text-xs text-zinc-500">No activity records yet.</p>
                  ) : (
                    details.activity.map((a) => (
                      <div key={a.id} className="rounded bg-zinc-950 px-3 py-2 text-xs flex justify-between gap-2">
                        <div>
                          <span className="font-mono text-indigo-400 mr-2">{a.activity_type}</span>
                          <span className="text-zinc-200">{a.summary}</span>
                        </div>
                        <span className="text-[11px] text-zinc-500 shrink-0">
                          {new Date(a.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Reason-Coded Support Inspection */}
              <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-4 space-y-3">
                <h3 className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                  <Eye className="h-3.5 w-3.5" />
                  Audited Support Inspection (Privacy Safeguarded)
                </h3>
                <div className="grid gap-2 sm:grid-cols-3">
                  <select
                    value={supportScope}
                    onChange={(e) => setSupportScope(e.target.value as typeof supportScope)}
                    className="h-8 rounded border border-amber-500/40 bg-zinc-950 px-2 text-xs text-white"
                  >
                    <option value="profile_diagnostics">Profile & Reminders Metadata</option>
                    <option value="calendar_events">User Events (Audited)</option>
                    <option value="tasks">User Tasks (Audited)</option>
                    <option value="ai_conversations">AI Conversation Headers (Audited)</option>
                  </select>
                  <Input
                    value={supportReason}
                    onChange={(e) => setSupportReason(e.target.value)}
                    placeholder="Reason / Ticket ID (required)"
                    className="h-8 text-xs bg-zinc-950 border-zinc-700 text-white"
                  />
                  <Button
                    size="sm"
                    onClick={() => void runSupportInspect()}
                    className="h-8 text-xs bg-amber-600 text-white"
                  >
                    Run Audited Inspect
                  </Button>
                </div>
                {supportRecords ? (
                  <pre className="max-h-40 overflow-auto rounded bg-zinc-950 p-2 text-[11px] text-zinc-300">
                    {JSON.stringify(supportRecords, null, 2)}
                  </pre>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-xs text-zinc-500">
              Select a user to inspect full profile, location history, device sessions, consents & activity.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

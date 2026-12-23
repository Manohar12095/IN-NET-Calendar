"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound, Shield, ShieldAlert, Smartphone, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SecurityPayload {
  canManageSecurity?: boolean;
  securityConfig: {
    minPasswordLength: number;
    requireUppercase: boolean;
    requireNumber: boolean;
    requireAdminMfa: boolean;
    sessionDurationHours: number;
    allowPublicSignup: boolean;
    allowGoogleAuth: boolean;
    allowAgentAccess: boolean;
    apiRateLimitPerMin: number;
    uploadMaxBytes: number;
    userStorageQuotaBytes: number;
    allowedMimeTypes: string[];
  } | null;
  adminAccount: {
    id: string;
    login_id: string;
    mfa_enabled: boolean;
  } | null;
  activeAdminSessions: Array<{
    id: string;
    admin_user_id: string;
    mfa_verified: boolean;
    ip: string | null;
    user_agent: string | null;
    expires_at: string;
  }>;
  activeUserSessions: Array<{
    id: string;
    user_id: string;
    device_name: string | null;
    browser_name: string | null;
    ip: string | null;
    last_active_at: string;
  }>;
  suspiciousOrFailedLogins: Array<{
    id: string;
    email: string | null;
    auth_method: string;
    success: boolean;
    suspicious: boolean;
    failure_reason: string | null;
    ip: string | null;
    created_at: string;
  }>;
}

export function AdminSecurityWorkspace() {
  const [data, setData] = useState<SecurityPayload | null>(null);
  const [policy, setPolicy] = useState<SecurityPayload["securityConfig"] | null>(null);
  const [beginPassword, setBeginPassword] = useState("");
  const [disablePassword, setDisablePassword] = useState("");
  const [mfaSetup, setMfaSetup] = useState<{
    secret: string;
    otpauthUri: string;
    setupToken: string;
  } | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/security");
    if (res.ok) {
      const json = (await res.json()) as SecurityPayload;
      setData(json);
      setPolicy(json.securityConfig);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function beginMfa() {
    if (!beginPassword) {
      setNotice("Enter your current password to begin MFA setup.");
      return;
    }
    const res = await fetch("/api/admin/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "begin_mfa_setup", password: beginPassword }),
    });
    const json = (await res.json().catch(() => null)) as {
      secret?: string;
      otpauthUri?: string;
      setupToken?: string;
      error?: string;
    } | null;
    if (!res.ok || !json?.secret || !json.otpauthUri || !json.setupToken) {
      setNotice(json?.error ?? "Unable to start MFA setup");
      return;
    }
    setBeginPassword("");
    setMfaSetup({
      secret: json.secret,
      otpauthUri: json.otpauthUri,
      setupToken: json.setupToken,
    });
    setRecoveryCodes(null);
    setNotice(null);
  }

  async function confirmMfa() {
    if (!mfaSetup || mfaCode.length !== 6) return;
    const res = await fetch("/api/admin/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "confirm_mfa_setup",
        setupToken: mfaSetup.setupToken,
        code: mfaCode,
      }),
    });
    const json = (await res.json().catch(() => null)) as {
      recoveryCodes?: string[];
      error?: string;
    } | null;
    if (!res.ok) {
      setNotice(json?.error ?? "MFA verification failed");
      return;
    }
    setMfaSetup(null);
    setMfaCode("");
    setRecoveryCodes(json?.recoveryCodes ?? []);
    setNotice("Two-factor authentication enabled! Store your recovery codes safely.");
    await load();
  }

  async function disableMfa() {
    if (!disablePassword) {
      setNotice("Enter your current password to disable MFA.");
      return;
    }
    const res = await fetch("/api/admin/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "disable_mfa", password: disablePassword }),
    });
    const json = (await res.json().catch(() => null)) as { error?: string } | null;
    if (!res.ok) {
      setNotice(json?.error ?? "Unable to disable MFA");
      return;
    }
    setDisablePassword("");
    setNotice("2FA disabled on your admin account.");
    await load();
  }

  async function savePolicy() {
    if (!policy) return;
    const res = await fetch("/api/admin/security", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(policy),
    });
    const json = (await res.json().catch(() => null)) as { error?: string } | null;
    if (res.ok) {
      setNotice("Security & file upload quota policy saved.");
      await load();
    } else {
      setNotice(json?.error ?? "Unable to save security policy");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Shield className="h-6 w-6 text-indigo-400" />
          Security Centre & 2FA Controls
        </h1>
        <p className="text-xs text-zinc-400">
          Administrative TOTP two-factor authentication, session revocation, suspicious login monitoring, and file upload size quotas
        </p>
      </div>

      {notice ? (
        <div className="rounded-lg border border-indigo-500/40 bg-indigo-950/30 px-4 py-2 text-xs text-indigo-200">
          {notice}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Admin MFA */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-emerald-400" />
              Administrator Two-Factor Authentication
            </h2>
            <Badge
              className={
                data?.adminAccount?.mfa_enabled
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-zinc-800 text-zinc-400"
              }
            >
              {data?.adminAccount?.mfa_enabled ? "Enabled" : "Not Enabled"}
            </Badge>
          </div>

          {recoveryCodes ? (
            <div className="rounded-lg border border-amber-500/40 bg-amber-950/20 p-3 space-y-2">
              <p className="text-xs font-semibold text-amber-200">
                Save these one-time recovery codes now (shown once):
              </p>
              <div className="grid grid-cols-2 gap-1 font-mono text-xs text-white">
                {recoveryCodes.map((c) => (
                  <span key={c} className="rounded bg-zinc-950 px-2 py-1">{c}</span>
                ))}
              </div>
            </div>
          ) : null}

          {!mfaSetup ? (
            <div className="space-y-2">
              {!data?.adminAccount?.mfa_enabled ? (
                <div className="flex flex-wrap gap-2">
                  <Input
                    type="password"
                    autoComplete="current-password"
                    value={beginPassword}
                    onChange={(e) => setBeginPassword(e.target.value)}
                    placeholder="Current password"
                    className="bg-zinc-900 border-zinc-700 text-white w-56"
                  />
                  <Button size="sm" onClick={() => void beginMfa()} className="bg-indigo-600 text-white">
                    <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                    Setup TOTP 2FA
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Input
                    type="password"
                    autoComplete="current-password"
                    value={disablePassword}
                    onChange={(e) => setDisablePassword(e.target.value)}
                    placeholder="Current password"
                    className="bg-zinc-900 border-zinc-700 text-white w-56"
                  />
                  <Button size="sm" variant="outline" onClick={() => void disableMfa()} className="border-red-500/40 text-red-300">
                    Disable 2FA
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 rounded-lg bg-zinc-950 p-4 border border-zinc-800">
              <p className="text-xs text-zinc-300">
                Add secret to Google Authenticator / Authy / 1Password:
              </p>
              <p className="font-mono text-xs text-indigo-300 break-all bg-zinc-900 p-2 rounded">
                {mfaSetup.secret}
              </p>
              <p className="text-[11px] text-zinc-500 break-all">URI: {mfaSetup.otpauthUri}</p>
              <div className="flex gap-2">
                <Input
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  className="bg-zinc-900 border-zinc-700 text-white w-44"
                />
                <Button size="sm" onClick={() => void confirmMfa()} className="bg-emerald-600 text-white">
                  Verify & Activate
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Security & Upload Policies */}
        {data?.canManageSecurity && policy ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              Authentication & Media Upload Quotas
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs text-zinc-400">Min Password Length</Label>
                <Input
                  type="number"
                  value={policy.minPasswordLength}
                  onChange={(e) => setPolicy({ ...policy, minPasswordLength: Number(e.target.value) })}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-400">Admin Session Hours</Label>
                <Input
                  type="number"
                  value={policy.sessionDurationHours}
                  onChange={(e) => setPolicy({ ...policy, sessionDurationHours: Number(e.target.value) })}
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-400">Max Upload File Size (MB)</Label>
                <Input
                  type="number"
                  value={Math.round(policy.uploadMaxBytes / (1024 * 1024))}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      uploadMaxBytes: Math.max(1, Number(e.target.value)) * 1024 * 1024,
                    })
                  }
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-400">Per-User Storage Quota (MB)</Label>
                <Input
                  type="number"
                  value={Math.round(policy.userStorageQuotaBytes / (1024 * 1024))}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      userStorageQuotaBytes: Math.max(5, Number(e.target.value)) * 1024 * 1024,
                    })
                  }
                  className="bg-zinc-950 border-zinc-700 text-white"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-zinc-300 pt-1">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={policy.allowPublicSignup}
                  onChange={(e) => setPolicy({ ...policy, allowPublicSignup: e.target.checked })}
                />
                Allow Public Signup
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={policy.allowAgentAccess}
                  onChange={(e) => setPolicy({ ...policy, allowAgentAccess: e.target.checked })}
                />
                Allow MCP / Agent Linking
              </label>
            </div>
            <Button size="sm" onClick={() => void savePolicy()} className="bg-indigo-600 text-white">
              Save Security Policy
            </Button>
          </div>
        ) : null}
      </div>

      {/* Active Sessions & Suspicious Logins */}
      {data?.canManageSecurity ? (
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">
            Active Admin Sessions ({data?.activeAdminSessions.length ?? 0})
          </h3>
          {(data?.activeAdminSessions ?? []).map((s) => (
            <div key={s.id} className="rounded bg-zinc-950 p-2.5 text-xs flex items-center justify-between gap-2">
              <div className="truncate">
                <p className="text-zinc-200 truncate">{s.user_agent ?? "Browser Session"}</p>
                <p className="text-[11px] text-zinc-500">
                  IP: {s.ip ?? "n/a"} · MFA: {s.mfa_verified ? "Yes" : "No"}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                onClick={async () => {
                  await fetch("/api/admin/security", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "revoke_admin_session", sessionId: s.id }),
                  });
                  await load();
                }}
                className="h-7 w-7 text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            Suspicious & Failed Login Attempts
          </h3>
          {(data?.suspiciousOrFailedLogins ?? []).length === 0 ? (
            <p className="text-xs text-zinc-500 py-4 text-center">No failed or suspicious logins detected.</p>
          ) : (
            (data?.suspiciousOrFailedLogins ?? []).map((l) => (
              <div key={l.id} className="rounded bg-zinc-950 p-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-white">{l.email ?? "Unknown"}</span>
                  <span className="text-red-300">{l.failure_reason ?? "Failed"}</span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  {l.auth_method} · IP {l.ip ?? "n/a"} · {new Date(l.created_at).toLocaleString()}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
      ) : null}
    </div>
  );
}

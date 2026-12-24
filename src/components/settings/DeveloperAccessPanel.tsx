"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  Bot,
  CalendarPlus,
  Check,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  Link2,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ApiKeyItem {
  id: string;
  name: string;
  key_prefix: string;
  created_via: string;
  permissions: Record<string, boolean>;
  expires_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

interface AgentLinkItem {
  id: string;
  label: string | null;
  permissions: Record<string, boolean>;
  expires_at: string;
  redeemed_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

interface ApiRequestLogItem {
  id: string;
  method: string;
  path: string;
  status_code: number;
  ip: string | null;
  created_at: string;
}

interface TimetablePreviewItem {
  title: string;
  location: string | null;
  day_of_week: string;
  start_at: string;
  end_at: string;
  rrule: string;
}

const DEFAULT_SCOPES = {
  read: true,
  create: true,
  update: false,
  complete: true,
  delete: false,
};

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function ScopeSelector({
  value,
  onChange,
}: {
  value: typeof DEFAULT_SCOPES;
  onChange: (next: typeof DEFAULT_SCOPES) => void;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      {(["read", "create", "update", "complete", "delete"] as const).map(
        (scope) => (
          <label
            key={scope}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs"
          >
            <input
              type="checkbox"
              checked={value[scope]}
              onChange={(e) =>
                onChange({ ...value, [scope]: e.target.checked })
              }
            />
            <span className="capitalize">{scope}</span>
          </label>
        )
      )}
    </div>
  );
}

export function DeveloperAccessPanel({
  initialFeedToken,
}: {
  initialFeedToken: string | null;
}) {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [links, setLinks] = useState<AgentLinkItem[]>([]);
  const [logs, setLogs] = useState<ApiRequestLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [keyName, setKeyName] = useState("");
  const [keyScopes, setKeyScopes] = useState(DEFAULT_SCOPES);
  const [newRawKey, setNewRawKey] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState(false);

  const [linkLabel, setLinkLabel] = useState("External Assistant");
  const [linkScopes, setLinkScopes] = useState(DEFAULT_SCOPES);
  const [newRedeemUrl, setNewRedeemUrl] = useState<string | null>(null);
  const [busyLink, setBusyLink] = useState(false);

  const [agentIdToLink, setAgentIdToLink] = useState("");
  const [agentLinkScopes, setAgentLinkScopes] = useState(DEFAULT_SCOPES);
  const [agentLinkNotice, setAgentLinkNotice] = useState<string | null>(null);

  // Start as null on both server and first client render so hydration matches;
  // the effect below fills in the origin-qualified URL after mount.
  const [feedUrl, setFeedUrl] = useState<string | null>(null);

  const [icsPreview, setIcsPreview] = useState<
    Array<{ title: string; start_at: string; rrule: string | null }>
  >([]);
  const [icsRawText, setIcsRawText] = useState<string | null>(null);
  const [icsStatus, setIcsStatus] = useState<string | null>(null);

  const [timetableEvents, setTimetableEvents] = useState<
    TimetablePreviewItem[]
  >([]);
  const [timetableStatus, setTimetableStatus] = useState<string | null>(null);

  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

  const loadDeveloperData = async () => {
    setLoading(true);
    try {
      const [keysRes, linksRes, logsRes] = await Promise.all([
        fetch("/api/keys"),
        fetch("/api/agent-links"),
        fetch("/api/api-requests"),
      ]);
      if (keysRes.ok) {
        const d = (await keysRes.json()) as { keys?: ApiKeyItem[] };
        setKeys(d.keys ?? []);
      }
      if (linksRes.ok) {
        const d = (await linksRes.json()) as { links?: AgentLinkItem[] };
        setLinks(d.links ?? []);
      }
      if (logsRes.ok) {
        const d = (await logsRes.json()) as { requests?: ApiRequestLogItem[] };
        setLogs(d.requests ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDeveloperData();
    if (initialFeedToken) {
      setFeedUrl(
        `${window.location.origin}/api/feed/ics?token=${encodeURIComponent(
          initialFeedToken
        )}`
      );
    }
  }, [initialFeedToken]);

  const copyValue = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedLabel(label);
    setTimeout(() => setCopiedLabel(null), 2000);
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyName.trim()) return;
    setBusyKey(true);
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: keyName.trim(),
          permissions: keyScopes,
        }),
      });
      const data = (await res.json()) as { rawKey?: string };
      if (res.ok && data.rawKey) {
        setNewRawKey(data.rawKey);
        setKeyName("");
        await loadDeveloperData();
      }
    } finally {
      setBusyKey(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    const res = await fetch(`/api/keys/${id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
    });
    if (res.ok) await loadDeveloperData();
  };

  const handleCreateAccessLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyLink(true);
    try {
      const res = await fetch("/api/agent-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: linkLabel.trim() || "Agent Link",
          permissions: linkScopes,
          expires_in_hours: 24,
        }),
      });
      const data = (await res.json()) as { redeemUrl?: string };
      if (res.ok && data.redeemUrl) {
        setNewRedeemUrl(data.redeemUrl);
        await loadDeveloperData();
      }
    } finally {
      setBusyLink(false);
    }
  };

  const handleRevokeLink = async (id: string) => {
    const res = await fetch(`/api/agent-links/${id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
    });
    if (res.ok) await loadDeveloperData();
  };

  const handleLinkAgentAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAgentLinkNotice(null);
    const res = await fetch("/api/agents/link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agent_account_id: agentIdToLink.trim(),
        permissions: agentLinkScopes,
      }),
    });
    const data = (await res.json()) as { error?: string; linked?: boolean };
    if (res.ok) {
      setAgentLinkNotice("Agent linked cleanly! Its API key now operates within these scopes.");
      setAgentIdToLink("");
      await loadDeveloperData();
    } else {
      setAgentLinkNotice(data.error ?? "Failed to link agent ID.");
    }
  };

  const handleRotateFeedUrl = async () => {
    const res = await fetch("/api/feed/ics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const data = (await res.json()) as { feedUrl?: string };
    if (res.ok && data.feedUrl) {
      setFeedUrl(data.feedUrl);
    }
  };

  const handleIcsUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setIcsRawText(text);
    setIcsStatus("Parsing .ics events...");
    const res = await fetch("/api/import/ics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ icsText: text, confirm: false }),
    });
    const data = (await res.json()) as {
      events?: Array<{ title: string; start_at: string; rrule: string | null }>;
      count?: number;
      error?: string;
    };
    if (res.ok && data.events) {
      setIcsPreview(data.events);
      setIcsStatus(`Ready to import ${data.count ?? data.events.length} events.`);
    } else {
      setIcsStatus(data.error ?? "Could not parse ICS file.");
    }
  };

  const handleConfirmIcsImport = async () => {
    if (!icsRawText) return;
    setIcsStatus("Importing...");
    const res = await fetch("/api/import/ics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ icsText: icsRawText, confirm: true }),
    });
    const data = (await res.json()) as { createdCount?: number; error?: string };
    if (res.ok) {
      setIcsPreview([]);
      setIcsRawText(null);
      setIcsStatus(`Imported ${data.createdCount ?? 0} events cleanly!`);
    } else {
      setIcsStatus(data.error ?? "ICS import failed.");
    }
  };

  const handleTimetableUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setTimetableStatus("Analyzing timetable image with AI...");
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result ?? "");
      const mediaType =
        file.type === "image/jpeg" || file.type === "image/webp"
          ? file.type
          : "image/png";
      const res = await fetch("/api/import/timetable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "extract",
          imageBase64: dataUrl,
          mediaType,
        }),
      });
      const data = (await res.json()) as {
        events?: TimetablePreviewItem[];
        error?: string;
      };
      if (res.ok && data.events) {
        setTimetableEvents(data.events);
        setTimetableStatus(
          `Extracted ${data.events.length} recurring timetable blocks.`
        );
      } else {
        setTimetableStatus(data.error ?? "Timetable extraction unavailable.");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmTimetable = async () => {
    if (timetableEvents.length === 0) return;
    const res = await fetch("/api/import/timetable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "commit", events: timetableEvents }),
    });
    const data = (await res.json()) as { createdCount?: number; error?: string };
    if (res.ok) {
      setTimetableEvents([]);
      setTimetableStatus(`Added ${data.createdCount ?? 0} recurring classes/events!`);
    } else {
      setTimetableStatus(data.error ?? "Failed to save extracted events.");
    }
  };

  const handleEnableBrowserPush = async () => {
    const publicVapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!publicVapidKey) {
      setPushStatus(
        "VAPID public key is not configured yet. Add NEXT_PUBLIC_VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY in environment variables to enable browser push."
      );
      return;
    }
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPushStatus("This browser does not support Web Push notifications.");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushStatus("Notification permission was denied in browser settings.");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicVapidKey),
      });
      const json = sub.toJSON();
      const res = await fetch("/api/reminders/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: sub.endpoint,
          keys: {
            p256dh: json.keys?.p256dh ?? "",
            auth: json.keys?.auth ?? "",
          },
        }),
      });
      if (res.ok) {
        setPushStatus("Web Push notifications enabled for this device!");
      } else {
        setPushStatus("Could not store push subscription.");
      }
    } catch (err) {
      setPushStatus(
        err instanceof Error ? err.message : "Failed to subscribe to Web Push."
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Web Push Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BellRing className="h-4 w-4 text-accent" />
            Device Push Notifications
          </CardTitle>
          <CardDescription>
            Receive background reminder notifications even when the tab is closed
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" onClick={handleEnableBrowserPush}>
              Enable Web Push on this browser
            </Button>
            {pushStatus && (
              <p className="text-xs text-muted-foreground">{pushStatus}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Export, ICS Subscribe & Import */}
      <Card>
        <CardHeader>
          <CardTitle>Backups, `.ics` Sync Feed &amp; Timetable Import</CardTitle>
          <CardDescription>
            Export your entire workspace, subscribe in Google/Apple Calendar, or import existing schedules
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 text-sm">
          <div className="flex flex-wrap gap-2">
            {/* API download endpoints are intentionally plain anchors, not Next.js page links. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/api/export/json"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON Backup
            </a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/api/export/ics"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
            >
              <Download className="h-3.5 w-3.5" />
              Download `.ics` Calendar
            </a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/api/export/ics?include_global=true"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
            >
              <Download className="h-3.5 w-3.5" />
              Export `.ics` + Regional Holidays
            </a>
          </div>

          <div className="space-y-2 rounded-xl border border-border p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold">Live `.ics` Subscribe Feed URL</p>
                <p className="text-[11px] text-muted-foreground">
                  Secret read-only URL for Google Calendar, Apple Calendar, or Outlook
                </p>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={handleRotateFeedUrl}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                {feedUrl ? "Rotate URL" : "Generate URL"}
              </Button>
            </div>
            {feedUrl && (
              <div className="flex items-center gap-2 rounded-lg bg-muted/40 p-2 font-mono text-[11px]">
                <span className="min-w-0 flex-1 truncate">{feedUrl}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => void copyValue(feedUrl, "ics")}
                >
                  {copiedLabel === "ics" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-border p-3.5">
              <Label htmlFor="upload-ics-file" className="text-xs font-semibold">
                Import `.ics` Calendar File
              </Label>
              <input
                id="upload-ics-file"
                type="file"
                accept=".ics,text/calendar"
                onChange={handleIcsUpload}
                className="block w-full text-xs text-muted-foreground"
              />
              {icsStatus && (
                <p className="text-[11px] text-muted-foreground">{icsStatus}</p>
              )}
              {icsPreview.length > 0 && (
                <div className="space-y-2 pt-1">
                  <ul className="max-h-28 space-y-1 overflow-y-auto text-[11px]">
                    {icsPreview.slice(0, 6).map((ev, i) => (
                      <li key={i} className="truncate">
                        • {ev.title} ({ev.start_at.slice(0, 10)})
                      </li>
                    ))}
                  </ul>
                  <Button type="button" size="sm" onClick={handleConfirmIcsImport}>
                    <Upload className="mr-1.5 h-3.5 w-3.5" />
                    Confirm Import ({icsPreview.length})
                  </Button>
                </div>
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-border p-3.5">
              <Label htmlFor="upload-timetable-image" className="text-xs font-semibold">
                AI Timetable Screenshot Import
              </Label>
              <input
                id="upload-timetable-image"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleTimetableUpload}
                className="block w-full text-xs text-muted-foreground"
              />
              {timetableStatus && (
                <p className="text-[11px] text-muted-foreground">{timetableStatus}</p>
              )}
              {timetableEvents.length > 0 && (
                <div className="space-y-2 pt-1">
                  <ul className="max-h-28 space-y-1 overflow-y-auto text-[11px]">
                    {timetableEvents.map((ev, i) => (
                      <li key={i} className="truncate">
                        • {ev.day_of_week}: {ev.title}
                      </li>
                    ))}
                  </ul>
                  <Button type="button" size="sm" onClick={handleConfirmTimetable}>
                    <CalendarPlus className="mr-1.5 h-3.5 w-3.5" />
                    Import {timetableEvents.length} Classes
                  </Button>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* API Keys */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-accent" />
                Developer API Keys &amp; MCP Access
              </CardTitle>
              <CardDescription>
                Scoped Argon2id Bearer credentials for scripts, webhooks, and external MCP clients
              </CardDescription>
            </div>
            <Link
              href="/docs"
              className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
            >
              API &amp; MCP Docs
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <form onSubmit={handleCreateKey} className="space-y-3 rounded-xl border border-border p-3.5">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div className="space-y-1">
                <Label htmlFor="new-api-key-name" className="text-xs">
                  New key label
                </Label>
                <Input
                  id="new-api-key-name"
                  placeholder="e.g., Claude Desktop MCP / Work Script"
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={busyKey || !keyName.trim()}>
                {busyKey && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                Create API Key
              </Button>
            </div>
            <ScopeSelector value={keyScopes} onChange={setKeyScopes} />
          </form>

          {newRawKey && (
            <div className="space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs">
              <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                Copy this secret key now — it cannot be shown again:
              </p>
              <div className="flex items-center gap-2 rounded-lg bg-background p-2 font-mono text-[11px]">
                <span className="min-w-0 flex-1 break-all">{newRawKey}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyValue(newRawKey, "apikey")}
                >
                  {copiedLabel === "apikey" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {loading ? (
              <p className="text-xs text-muted-foreground">Loading keys...</p>
            ) : keys.length === 0 ? (
              <p className="text-xs text-muted-foreground">No API keys created yet.</p>
            ) : (
              keys.map((k) => (
                <div
                  key={k.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 font-medium">
                      <span>{k.name}</span>
                      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                        {k.key_prefix}…
                      </code>
                      {k.revoked_at && (
                        <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] text-red-600">
                          Revoked
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Scopes:{" "}
                      {Object.entries(k.permissions)
                        .filter(([, on]) => on)
                        .map(([s]) => s)
                        .join(", ") || "none"}
                      {k.last_used_at
                        ? ` · Last used ${new Date(k.last_used_at).toLocaleDateString()}`
                        : ""}
                    </p>
                  </div>
                  {!k.revoked_at && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleRevokeKey(k.id)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="mr-1 h-3.5 w-3.5" />
                      Revoke
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Agent Access Links & Unlinked Agent Linking */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-accent" />
            Agent Access Links &amp; Agent Linking
          </CardTitle>
          <CardDescription>
            Issue single-use redeem links or approve self-registered AI agents
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form onSubmit={handleCreateAccessLink} className="space-y-3 rounded-xl border border-border p-3.5">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div className="space-y-1">
                <Label htmlFor="agent-link-label" className="text-xs">
                  Single-use access link label (24h expiry)
                </Label>
                <Input
                  id="agent-link-label"
                  value={linkLabel}
                  onChange={(e) => setLinkLabel(e.target.value)}
                />
              </div>
              <Button type="submit" variant="outline" disabled={busyLink}>
                <Link2 className="mr-1.5 h-3.5 w-3.5" />
                Generate Access Link
              </Button>
            </div>
            <ScopeSelector value={linkScopes} onChange={setLinkScopes} />
          </form>

          {newRedeemUrl && (
            <div className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 p-3 text-xs">
              <span className="min-w-0 flex-1 break-all font-mono text-[11px]">
                {newRedeemUrl}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void copyValue(newRedeemUrl, "redeem")}
              >
                {copiedLabel === "redeem" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
            </div>
          )}

          {links.length > 0 && (
            <div className="space-y-1.5">
              {links.slice(0, 5).map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-medium">{l.label ?? "Agent Link"}</span>{" "}
                    <span className="text-[11px] text-muted-foreground">
                      {l.redeemed_at
                        ? "· Redeemed"
                        : l.revoked_at
                          ? "· Revoked"
                          : `· Expires ${new Date(l.expires_at).toLocaleString()}`}
                    </span>
                  </div>
                  {!l.redeemed_at && !l.revoked_at && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleRevokeLink(l.id)}
                    >
                      Revoke
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleLinkAgentAccount} className="space-y-3 rounded-xl border border-border p-3.5">
            <Label htmlFor="link-agent-uuid" className="text-xs font-semibold">
              Approve Self-Registered Agent by Account ID
            </Label>
            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <Input
                id="link-agent-uuid"
                placeholder="Paste Agent Account UUID (from /login/agent/register)"
                value={agentIdToLink}
                onChange={(e) => setAgentIdToLink(e.target.value)}
              />
              <Button type="submit" variant="secondary" disabled={!agentIdToLink.trim()}>
                Link Agent
              </Button>
            </div>
            <ScopeSelector value={agentLinkScopes} onChange={setAgentLinkScopes} />
            {agentLinkNotice && (
              <p className="text-xs text-muted-foreground">{agentLinkNotice}</p>
            )}
          </form>

          {/* Recent API & MCP Activity Log */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-muted-foreground">
              Recent External API &amp; MCP Calls
            </h3>
            {logs.length === 0 ? (
              <p className="text-xs text-muted-foreground">No external requests recorded yet.</p>
            ) : (
              <div className="max-h-48 overflow-y-auto rounded-xl border border-border text-[11px]">
                <table className="w-full text-left">
                  <thead className="bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="px-3 py-1.5">Method</th>
                      <th className="px-3 py-1.5">Path</th>
                      <th className="px-3 py-1.5">Status</th>
                      <th className="px-3 py-1.5">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {logs.slice(0, 20).map((log) => (
                      <tr key={log.id}>
                        <td className="px-3 py-1.5 font-mono font-semibold">{log.method}</td>
                        <td className="px-3 py-1.5 font-mono">{log.path}</td>
                        <td className="px-3 py-1.5 font-mono">{log.status_code}</td>
                        <td className="px-3 py-1.5 text-muted-foreground">
                          {new Date(log.created_at).toLocaleTimeString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

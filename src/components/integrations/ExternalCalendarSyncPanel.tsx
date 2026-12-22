"use client";

import { useCallback, useEffect, useState } from "react";
import { Calendar, CheckCircle2, RefreshCw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface SyncBundle {
  googleConfigured: boolean;
  outlookConfigured: boolean;
  connections: Array<{
    id: string;
    provider: "google_calendar" | "outlook_calendar";
    account_email: string;
    display_name: string | null;
    status: string;
    last_sync_at: string | null;
    last_error: string | null;
  }>;
  mappings: Array<{
    id: string;
    connection_id: string;
    external_calendar_name: string;
    sync_direction: "read_only" | "two_way";
    sync_enabled: boolean;
    last_synced_at: string | null;
  }>;
  logs: Array<{
    id: string;
    level: string;
    message: string;
    created_at: string;
  }>;
}

export function ExternalCalendarSyncPanel() {
  const [data, setData] = useState<SyncBundle | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/calendar-sync/connections");
    if (res.ok) setData((await res.json()) as SyncBundle);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function syncNow(connectionId: string) {
    setSyncingId(connectionId);
    setNotice(null);
    try {
      const res = await fetch("/api/calendar-sync/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionId }),
      });
      const json = (await res.json().catch(() => null)) as {
        pulled?: number;
        pushed?: number;
        error?: string;
      } | null;
      if (!res.ok) {
        setNotice(json?.error ?? "Sync failed");
      } else {
        setNotice(
          `Sync completed: ${json?.pulled ?? 0} pulled, ${json?.pushed ?? 0} pushed.`
        );
      }
      await load();
    } finally {
      setSyncingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Calendar className="h-4 w-4 text-primary" />
          External Calendar Synchronization (Google Calendar &amp; Microsoft Outlook Calendar)
        </CardTitle>
        <CardDescription>
          Connect Google Calendar and Microsoft Outlook Calendar independently of your email &amp; messaging integrations. Choose Read-Only or Two-Way sync per calendar.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {notice ? (
          <div className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-xs text-primary">
            {notice}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={data ? !data.googleConfigured : false}
            onClick={() => window.location.assign("/api/calendar-sync/oauth/google/start")}
          >
            Connect Google Calendar
            {data && !data.googleConfigured ? " (Env setup needed)" : ""}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={data ? !data.outlookConfigured : false}
            onClick={() => window.location.assign("/api/calendar-sync/oauth/outlook/start")}
          >
            Connect Microsoft Outlook Calendar
            {data && !data.outlookConfigured ? " (Env setup needed)" : ""}
          </Button>
        </div>

        {(data?.connections ?? []).map((conn) => {
          const calMaps = (data?.mappings ?? []).filter(
            (m) => m.connection_id === conn.id
          );
          return (
            <div
              key={conn.id}
              className="rounded-xl border border-border p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    {conn.provider === "google_calendar"
                      ? "Google Calendar"
                      : "Microsoft Outlook Calendar"}{" "}
                    — {conn.account_email}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Status: {conn.status} · Last sync:{" "}
                    {conn.last_sync_at
                      ? new Date(conn.last_sync_at).toLocaleString()
                      : "Never"}
                  </p>
                  {conn.last_error ? (
                    <p className="text-xs text-destructive">{conn.last_error}</p>
                  ) : null}
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={syncingId === conn.id}
                    onClick={() => void syncNow(conn.id)}
                  >
                    <RefreshCw
                      className={`mr-1.5 h-3.5 w-3.5 ${syncingId === conn.id ? "animate-spin" : ""}`}
                    />
                    Sync Now
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={async () => {
                      await fetch(
                        `/api/calendar-sync/connections?connectionId=${conn.id}`,
                        { method: "DELETE" }
                      );
                      await load();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {calMaps.length > 0 ? (
                <div className="space-y-1.5 border-t border-border pt-2">
                  {calMaps.map((m) => (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={m.sync_enabled}
                          onChange={async (e) => {
                            await fetch("/api/calendar-sync/connections", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                mappingId: m.id,
                                sync_enabled: e.target.checked,
                              }),
                            });
                            await load();
                          }}
                        />
                        <span>{m.external_calendar_name}</span>
                      </label>
                      <select
                        value={m.sync_direction}
                        onChange={async (e) => {
                          await fetch("/api/calendar-sync/connections", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              mappingId: m.id,
                              sync_direction: e.target.value,
                            }),
                          });
                          await load();
                        }}
                        className="h-7 rounded border border-input bg-background px-2 text-xs"
                      >
                        <option value="read_only">Read-only (Pull)</option>
                        <option value="two_way">Two-way Sync</option>
                      </select>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}

        {(data?.logs ?? []).length > 0 ? (
          <div className="space-y-1 pt-2 border-t border-border">
            <p className="text-xs font-semibold text-muted-foreground">
              Recent Calendar Sync Activity
            </p>
            {data?.logs.slice(0, 5).map((l) => (
              <div key={l.id} className="text-[11px] flex justify-between gap-2">
                <span>
                  <Badge variant="outline" className="mr-1.5 text-[9px]">{l.level}</Badge>
                  {l.message}
                </span>
                <span className="text-muted-foreground shrink-0">
                  {new Date(l.created_at).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Blocks,
  Calendar,
  CheckCircle2,
  Loader2,
  Plug,
  RefreshCw,
  ScrollText,
  Webhook,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConnectionsPanel } from "@/components/integrations/ConnectionsPanel";
import { ExternalCalendarSyncPanel } from "@/components/integrations/ExternalCalendarSyncPanel";
import { ProjectsPanel } from "@/components/integrations/ProjectsPanel";
import { ActivityPanel } from "@/components/integrations/ActivityPanel";
import { apiRequest, errorMessage } from "@/components/integrations/shared";
import type {
  IntegrationActivity,
  ProviderMeta,
  SanitizedConnection,
  SanitizedProject,
} from "@/lib/integrations/types";

interface HubResponse {
  siteUrl: string;
  providers: ProviderMeta[];
  connections: SanitizedConnection[];
  projects: SanitizedProject[];
  activity: IntegrationActivity[];
  updated_at: string;
}

type TabId = "connections" | "calendars" | "projects" | "activity";

const TABS: Array<{
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "connections", label: "Connections", icon: Plug },
  { id: "calendars", label: "Calendar Sync", icon: Calendar },
  { id: "projects", label: "Projects & Webhooks", icon: Webhook },
  { id: "activity", label: "Activity", icon: ScrollText },
];

const OAUTH_ERROR_TEXT: Record<string, string> = {
  missing_config:
    "OAuth is not configured on the server yet. Add the required client ID and secret environment variables, then redeploy.",
  denied: "Access was denied on the provider consent screen.",
  invalid_state: "The OAuth session expired or was invalid. Please try connecting again.",
  exchange_failed:
    "Could not exchange the authorization code for tokens. Check the OAuth client settings and redirect URI.",
  missing_code: "The provider did not return an authorization code.",
  unsupported_provider: "Unsupported OAuth provider.",
  start_failed: "Could not start the OAuth flow.",
};

export function IntegrationsClient() {
  const searchParams = useSearchParams();
  const [data, setData] = useState<HubResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("connections");
  const [banner, setBanner] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const load = useCallback(async (showSpinner: boolean): Promise<void> => {
    if (showSpinner) setLoading(true);
    else setRefreshing(true);
    try {
      const result = await apiRequest<HubResponse>("/api/integrations", {
        method: "GET",
      });
      setData(result);
      setError(null);
    } catch (err) {
      setError(errorMessage(err, "Failed to load integrations."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load(true);
  }, [load]);

  useEffect(() => {
    const connected = searchParams.get("connected");
    const oauthError = searchParams.get("oauth_error");
    const provider = searchParams.get("provider");
    const calConnected = searchParams.get("calendar_connected");
    const calError = searchParams.get("calendar_error");
    if (calConnected) {
      setBanner({
        type: "ok",
        text: `${calConnected === "google_calendar" ? "Google Calendar" : "Microsoft Outlook Calendar"} connected and initial sync started.`,
      });
      setTab("calendars");
    } else if (calError) {
      setBanner({
        type: "error",
        text: OAUTH_ERROR_TEXT[calError] ?? `Calendar OAuth notice: ${calError}`,
      });
      setTab("calendars");
    } else if (connected) {
      setBanner({
        type: "ok",
        text: `${connected === "gmail" ? "Gmail" : connected === "outlook" ? "Outlook" : connected} connected successfully.`,
      });
      setTab("connections");
    } else if (oauthError) {
      setBanner({
        type: "error",
        text:
          OAUTH_ERROR_TEXT[oauthError] ??
          `OAuth failed (${oauthError}${provider ? ` · ${provider}` : ""}).`,
      });
      setTab("connections");
    }
  }, [searchParams]);

  const connectedChats = useMemo(
    () =>
      data?.connections.filter(
        (c) => c.provider === "telegram" || c.provider === "whatsapp"
      ).length ?? 0,
    [data]
  );

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Blocks className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-foreground">
                Integrations
              </h1>
              <p className="text-sm text-muted-foreground">
                Connect Telegram, WhatsApp, Gmail, Outlook, Slack, Discord and
                any project or automation to IN NET Calendar.
              </p>
            </div>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={refreshing || loading}
          onClick={() => void load(false)}
        >
          <RefreshCw
            className={`mr-1.5 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>

      {banner ? (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm ${
            banner.type === "error"
              ? "border-destructive/40 bg-destructive/10 text-destructive"
              : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          }`}
        >
          <span className="flex items-start gap-2">
            {banner.type === "error" ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            {banner.text}
          </span>
          <button
            type="button"
            className="text-xs underline-offset-2 hover:underline"
            onClick={() => setBanner(null)}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading integrations…
          </CardContent>
        </Card>
      ) : error && !data ? (
        <Card>
          <CardContent className="space-y-3 p-8 text-center">
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void load(true)}
            >
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : data ? (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Card>
              <CardContent className="p-3.5">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  Connections
                </p>
                <p className="mt-1 text-lg font-semibold text-foreground">
                  {data.connections.length}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {connectedChats} chat bot
                  {connectedChats === 1 ? "" : "s"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  Projects
                </p>
                <p className="mt-1 text-lg font-semibold text-foreground">
                  {data.projects.length}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  API keys &amp; webhooks
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3.5">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  Recent activity
                </p>
                <p className="mt-1 text-lg font-semibold text-foreground">
                  {data.activity.length}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  inbound / outbound events
                </p>
              </CardContent>
            </Card>
          </div>

          <div
            role="tablist"
            aria-label="Integration sections"
            className="flex flex-wrap gap-1 rounded-lg border border-border bg-muted/40 p-1"
          >
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                  {item.id === "projects" && data.projects.length > 0 ? (
                    <span className="rounded-full bg-muted px-1.5 text-[10px]">
                      {data.projects.length}
                    </span>
                  ) : null}
                  {item.id === "activity" && data.activity.length > 0 ? (
                    <span className="rounded-full bg-muted px-1.5 text-[10px]">
                      {data.activity.length}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          ) : null}

          {tab === "connections" ? (
            <ConnectionsPanel
              siteUrl={data.siteUrl}
              providers={data.providers}
              connections={data.connections}
              onRefresh={() => load(false)}
            />
          ) : null}

          {tab === "calendars" ? <ExternalCalendarSyncPanel /> : null}

          {tab === "projects" ? (
            <ProjectsPanel
              siteUrl={data.siteUrl}
              projects={data.projects}
              onRefresh={() => load(false)}
            />
          ) : null}

          {tab === "activity" ? (
            <ActivityPanel
              activity={data.activity}
              onRefresh={() => load(false)}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

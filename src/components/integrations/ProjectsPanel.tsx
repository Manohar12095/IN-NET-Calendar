"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Trash2,
  Webhook,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { Switch } from "@/components/ui/switch";
import {
  CopyButton,
  SecretReveal,
  apiRequest,
  errorMessage,
  formatDateTime,
} from "@/components/integrations/shared";
import {
  PROJECT_EVENT_TYPES,
  type ProjectEventType,
  type SanitizedProject,
  type SanitizedWebhook,
} from "@/lib/integrations/types";

interface ProjectsPanelProps {
  siteUrl: string;
  projects: SanitizedProject[];
  onRefresh: () => Promise<void>;
}

interface RevealedItem {
  label: string;
  value: string;
  hint?: string;
}

function RevealedPanel({
  title,
  items,
  onDismiss,
}: {
  title: string;
  items: RevealedItem[];
  onDismiss: () => void;
}) {
  if (items.length === 0) return null;
  return (
    <Card className="border-primary/40">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-sm">{title}</CardTitle>
            <CardDescription className="text-xs">
              Copy these values now. Secrets are encrypted and cannot be shown
              again (rotate anytime to get new ones).
            </CardDescription>
          </div>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Dismiss credentials"
            onClick={onDismiss}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {items.map((item) => (
          <SecretReveal
            key={item.label}
            label={item.label}
            value={item.value}
            hint={item.hint}
          />
        ))}
      </CardContent>
    </Card>
  );
}

function EventPicker({
  selected,
  onChange,
  idPrefix,
}: {
  selected: string[];
  onChange: (next: string[]) => void;
  idPrefix: string;
}) {
  const allSelected = selected.includes("*");

  function toggleAll(checked: boolean): void {
    onChange(checked ? ["*"] : ["task.created", "task.completed", "reminder.due"]);
  }

  function toggleEvent(event: ProjectEventType, checked: boolean): void {
    const current = allSelected ? [...PROJECT_EVENT_TYPES] : selected.filter((e) => e !== "*");
    const next = checked
      ? Array.from(new Set([...current, event]))
      : current.filter((e) => e !== event);
    onChange(next.length === 0 ? ["*"] : next);
  }

  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-xs font-medium text-foreground">
        <input
          type="checkbox"
          checked={allSelected}
          onChange={(e) => toggleAll(e.target.checked)}
          className="h-3.5 w-3.5 accent-primary"
        />
        All events (*)
      </label>
      {!allSelected ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 sm:grid-cols-3">
          {PROJECT_EVENT_TYPES.map((event) => (
            <label
              key={event}
              htmlFor={`${idPrefix}-${event}`}
              className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground"
            >
              <input
                id={`${idPrefix}-${event}`}
                type="checkbox"
                checked={selected.includes(event)}
                onChange={(e) => toggleEvent(event, e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              {event}
            </label>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-muted-foreground">
          Every event will be delivered: tasks, events, reminders, and pings.
        </p>
      )}
    </div>
  );
}

export function ProjectsPanel({
  siteUrl,
  projects,
  onRefresh,
}: ProjectsPanelProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [revealed, setRevealed] = useState<{
    title: string;
    items: RevealedItem[];
  } | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Projects &amp; webhooks
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Connect future apps, bots, AI agents and no-code automations.
            Each project gets a scoped API key, an inbound webhook URL for
            natural-language or structured requests, and outbound webhooks with
            HMAC signatures for task, event and reminder events.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => setShowCreate((v) => !v)}
        >
          {showCreate ? (
            <>
              <X className="mr-1.5 h-4 w-4" /> Close
            </>
          ) : (
            <>
              <Plus className="mr-1.5 h-4 w-4" /> Connect a project
            </>
          )}
        </Button>
      </div>

      {revealed ? (
        <RevealedPanel
          title={revealed.title}
          items={revealed.items}
          onDismiss={() => setRevealed(null)}
        />
      ) : null}

      {showCreate ? (
        <CreateProjectForm
          onCreated={async (result) => {
            const items: RevealedItem[] = [
              {
                label: "Project API key (Bearer token)",
                value: result.api_key,
                hint: `Use with Authorization: Bearer <key> against ${siteUrl}/api/v1/* (read, create, update, complete, delete scopes).`,
              },
              {
                label: "Inbound webhook URL",
                value: result.project.inbound_url,
                hint: 'POST JSON such as {"text":"Pay rent tomorrow at 9am"} or {"action":"create_task","title":"…","due_at":"tomorrow 5pm"}.',
              },
              ...result.webhooks
                .filter((w) => w.signing_secret)
                .map((w) => ({
                  label: `Outbound signing secret for ${w.url}`,
                  value: w.signing_secret ?? "",
                  hint: `Verify X-INNET-Signature: sha256=HMAC_SHA256(secret, "\${X-INNET-Timestamp}.\${rawBody}")`,
                })),
            ];
            setRevealed({ title: `Credentials for “${result.project.name}”`, items });
            setShowCreate(false);
            await onRefresh();
          }}
        />
      ) : null}

      {projects.length === 0 && !showCreate ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            No projects connected yet. Click <strong>Connect a project</strong>{" "}
            to generate an API key, inbound webhook URL, and outbound webhook
            subscriptions.
          </CardContent>
        </Card>
      ) : null}

      <div className="space-y-4">
        {projects.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            siteUrl={siteUrl}
            onRefresh={onRefresh}
            onReveal={(title, items) => setRevealed({ title, items })}
          />
        ))}
      </div>

      <Card id="project-api-reference">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Inbound payload reference</CardTitle>
          <CardDescription className="text-xs">
            POST JSON to your project&apos;s inbound URL. The URL token is the
            credential — keep it secret and rotate it if it leaks.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <pre className="overflow-x-auto rounded-lg bg-muted/50 p-3 font-mono text-[11px] leading-relaxed text-foreground">
{`# Natural language (same commands as Telegram/WhatsApp)
{ "text": "remind me to call Alex at 5pm !high #work" }

# Structured actions
{ "action": "create_task", "title": "Pay rent", "due_at": "tomorrow 9am", "urgency": "high", "tags": ["home"] }
{ "action": "create_event", "title": "Team sync", "start_at": "2026-12-20T15:00:00Z", "location": "Zoom" }
{ "action": "create_reminder", "title": "Submit report", "remind_at": "in 2 hours" }
{ "action": "complete_task", "title": "Pay rent" }
{ "action": "delete_task", "title": "Old task" }
{ "action": "list_tasks", "status": "todo", "limit": 20 }
{ "action": "today" } | { "action": "agenda" } | { "action": "search", "q": "rent" }
{ "action": "ping" }`}
          </pre>
          <p className="text-xs text-muted-foreground">
            Outbound events are signed with{" "}
            <code className="font-mono">X-INNET-Signature</code> over{" "}
            <code className="font-mono">{"${timestamp}.${rawBody}"}</code> using
            the webhook&apos;s signing secret. Headers include{" "}
            <code className="font-mono">X-INNET-Event</code>,{" "}
            <code className="font-mono">X-INNET-Delivery</code> and{" "}
            <code className="font-mono">X-INNET-Timestamp</code>.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

interface CreateProjectResponse {
  project: SanitizedProject;
  api_key: string;
  webhooks: SanitizedWebhook[];
}

function CreateProjectForm({
  onCreated,
}: {
  onCreated: (result: CreateProjectResponse) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [events, setEvents] = useState<string[]>(["*"]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
      };
      if (webhookUrl.trim()) {
        payload.webhooks = [
          {
            url: webhookUrl.trim(),
            events,
            description: "Primary outbound webhook",
          },
        ];
      }
      const result = await apiRequest<CreateProjectResponse>(
        "/api/integrations/projects",
        { method: "POST", body: JSON.stringify(payload) }
      );
      setName("");
      setDescription("");
      setWebhookUrl("");
      setEvents(["*"]);
      await onCreated(result);
    } catch (err) {
      setError(errorMessage(err, "Failed to create project."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Connect a new project</CardTitle>
        <CardDescription className="text-xs">
          Generates a scoped API key and an inbound webhook URL. Outbound
          webhooks are optional and can be added now or later.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="project-name">Project name</Label>
              <Input
                id="project-name"
                required
                maxLength={80}
                placeholder="e.g. Portfolio site, Discord bot, n8n flow"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="project-desc">Description (optional)</Label>
              <Input
                id="project-desc"
                maxLength={500}
                placeholder="What will this project do?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="project-webhook">
              Outbound webhook URL (optional)
            </Label>
            <Input
              id="project-webhook"
              placeholder="https://your-project.example.com/api/innet-events"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
            />
            <p className="text-[11px] text-muted-foreground">
              Public HTTPS endpoint. We POST signed JSON when subscribed events
              happen (tasks/events/reminders).
            </p>
          </div>

          {webhookUrl.trim() ? (
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="mb-2 text-xs font-medium text-foreground">
                Deliver these events
              </p>
              <EventPicker
                selected={events}
                onChange={setEvents}
                idPrefix="create-project-events"
              />
            </div>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          ) : null}

          <Button type="submit" size="sm" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                Creating…
              </>
            ) : (
              <>
                <Plus className="mr-1.5 h-4 w-4" />
                Create project &amp; generate credentials
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function ProjectCard({
  project,
  siteUrl,
  onRefresh,
  onReveal,
}: {
  project: SanitizedProject;
  siteUrl: string;
  onRefresh: () => Promise<void>;
  onReveal: (title: string, items: RevealedItem[]) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pingResults, setPingResults] = useState<
    Array<{
      webhook_id: string;
      host: string;
      ok: boolean;
      status: number | null;
      error: string | null;
    }>
  >([]);
  const [addingWebhook, setAddingWebhook] = useState(false);

  async function run(key: string, action: () => Promise<void>): Promise<void> {
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err, "Action failed."));
    } finally {
      setBusy(null);
    }
  }

  async function toggleEnabled(checked: boolean): Promise<void> {
    await run("enabled", async () => {
      await apiRequest(`/api/integrations/projects/${project.id}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled: checked }),
      });
      await onRefresh();
    });
  }

  async function ping(): Promise<void> {
    await run("ping", async () => {
      const result = await apiRequest<{
        ok: boolean;
        results: Array<{
          webhook_id: string;
          host: string;
          ok: boolean;
          status: number | null;
          error: string | null;
        }>;
      }>(`/api/integrations/projects/${project.id}/ping`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setPingResults(result.results);
      setNotice(
        result.ok
          ? "Ping delivered to every enabled webhook."
          : "Some webhooks failed — see results below."
      );
      await onRefresh();
    });
  }

  async function rotateKey(): Promise<void> {
    if (
      !window.confirm(
        "Rotate the project API key? The old key will stop working immediately."
      )
    ) {
      return;
    }
    await run("rotate-key", async () => {
      const result = await apiRequest<{ api_key: string }>(
        `/api/integrations/projects/${project.id}/rotate-key`,
        { method: "POST", body: JSON.stringify({}) }
      );
      onReveal(`New API key for “${project.name}”`, [
        {
          label: "Project API key (shown once)",
          value: result.api_key,
          hint: `Use with Authorization: Bearer <key> against ${siteUrl}/api/v1/*.`,
        },
      ]);
      setNotice("API key rotated. The previous key was revoked.");
      await onRefresh();
    });
  }

  async function rotateInbound(): Promise<void> {
    if (
      !window.confirm(
        "Rotate the inbound webhook URL? The previous URL will stop working immediately."
      )
    ) {
      return;
    }
    await run("rotate-inbound", async () => {
      await apiRequest(`/api/integrations/projects/${project.id}/rotate-inbound`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setNotice("Inbound URL rotated.");
      await onRefresh();
    });
  }

  async function deleteProject(): Promise<void> {
    if (
      !window.confirm(
        `Disconnect “${project.name}”? Its API key will be revoked and inbound URL / outbound webhooks removed.`
      )
    ) {
      return;
    }
    await run("delete", async () => {
      await apiRequest(`/api/integrations/projects/${project.id}`, {
        method: "DELETE",
      });
      await onRefresh();
    });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-sm">{project.name}</CardTitle>
              {project.enabled ? (
                <Badge
                  variant="outline"
                  className="border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                >
                  Active
                </Badge>
              ) : (
                <Badge variant="muted">Disabled</Badge>
              )}
              <Badge variant="muted" className="font-mono text-[10px]">
                {project.api_key_prefix ?? "no api key"}…
              </Badge>
            </div>
            <CardDescription className="mt-1 text-xs">
              {project.description || "No description"}
              {" · "}created {formatDateTime(project.created_at)}
            </CardDescription>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <Label
                htmlFor={`project-enabled-${project.id}`}
                className="text-xs text-muted-foreground"
              >
                Enabled
              </Label>
              <Switch
                id={`project-enabled-${project.id}`}
                checked={project.enabled}
                disabled={busy !== null}
                onCheckedChange={(checked) => void toggleEnabled(checked)}
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Disconnect project"
              disabled={busy !== null}
              onClick={() => void deleteProject()}
            >
              {busy === "delete" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4 text-destructive" />
              )}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!project.enabled ? (
          <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-xs text-amber-700 dark:text-amber-400">
            This project is disabled: its inbound URL, API key and outbound
            webhooks are inactive until you enable it again.
          </p>
        ) : null}

        <div className="space-y-1.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Inbound webhook URL
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded bg-muted/50 px-2 py-1.5 font-mono text-[11px]">
              {project.inbound_url || "Unavailable"}
            </code>
            {project.inbound_url ? (
              <CopyButton value={project.inbound_url} label="Copy URL" />
            ) : null}
          </div>
          <p className="text-[11px] text-muted-foreground">
            POST JSON with <code className="font-mono">text</code> or{" "}
            <code className="font-mono">action</code> — see the payload
            reference below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy !== null}
            onClick={() => void ping()}
          >
            {busy === "ping" ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Radio className="mr-1.5 h-3.5 w-3.5" />
            )}
            Ping outbound webhooks
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy !== null}
            onClick={() => void rotateKey()}
          >
            {busy === "rotate-key" ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <KeyRound className="mr-1.5 h-3.5 w-3.5" />
            )}
            Rotate API key
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy !== null}
            onClick={() => void rotateInbound()}
          >
            {busy === "rotate-inbound" ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            )}
            Rotate inbound URL
          </Button>
        </div>

        {pingResults.length > 0 ? (
          <div className="space-y-1 rounded-lg border border-border bg-muted/30 p-2.5 text-xs">
            {pingResults.map((result) => (
              <p
                key={result.webhook_id}
                className={
                  result.ok
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-destructive"
                }
              >
                {result.ok ? "✓" : "✗"} {result.host} —{" "}
                {result.ok
                  ? `HTTP ${result.status ?? 200}`
                  : (result.error ?? `HTTP ${result.status ?? "error"}`)}
              </p>
            ))}
          </div>
        ) : null}

        <div className="space-y-2.5 rounded-lg border border-border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Webhook className="h-4 w-4 text-muted-foreground" />
              <p className="text-xs font-semibold text-foreground">
                Outbound webhooks
              </p>
              <Badge variant="muted" className="text-[10px]">
                {project.webhooks.length}
              </Badge>
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setAddingWebhook((v) => !v)}
            >
              {addingWebhook ? (
                <>
                  <X className="mr-1 h-3.5 w-3.5" /> Cancel
                </>
              ) : (
                <>
                  <Plus className="mr-1 h-3.5 w-3.5" /> Add webhook
                </>
              )}
            </Button>
          </div>

          {project.webhooks.length === 0 && !addingWebhook ? (
            <p className="text-xs text-muted-foreground">
              No outbound webhooks yet. Add one to receive signed event
              deliveries when tasks, events or reminders change.
            </p>
          ) : null}

          <div className="space-y-2">
            {project.webhooks.map((webhook) => (
              <WebhookRow
                key={webhook.id}
                projectId={project.id}
                webhook={webhook}
                onRefresh={onRefresh}
              />
            ))}
          </div>

          {addingWebhook ? (
            <AddWebhookForm
              projectId={project.id}
              onAdded={async (result) => {
                setAddingWebhook(false);
                onReveal(`New outbound webhook for “${project.name}”`, [
                  {
                    label: "Webhook signing secret (shown once)",
                    value: result.signing_secret,
                    hint: 'Verify X-INNET-Signature: sha256=HMAC_SHA256(secret, "${X-INNET-Timestamp}.${rawBody}")',
                  },
                ]);
                setNotice("Outbound webhook added.");
                await onRefresh();
              }}
            />
          ) : null}
        </div>

        {notice ? (
          <p className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" /> {notice}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="flex items-start gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-xs text-destructive"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {error}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function WebhookRow({
  projectId,
  webhook,
  onRefresh,
}: {
  projectId: string;
  webhook: SanitizedWebhook;
  onRefresh: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(key: string, action: () => Promise<void>): Promise<void> {
    setBusy(key);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err, "Action failed."));
    } finally {
      setBusy(null);
    }
  }

  async function toggleEnabled(checked: boolean): Promise<void> {
    await run("toggle", async () => {
      await apiRequest(
        `/api/integrations/projects/${projectId}/webhooks/${webhook.id}`,
        { method: "PATCH", body: JSON.stringify({ enabled: checked }) }
      );
      await onRefresh();
    });
  }

  async function remove(): Promise<void> {
    if (!window.confirm(`Remove webhook ${webhook.url}?`)) return;
    await run("delete", async () => {
      await apiRequest(
        `/api/integrations/projects/${projectId}/webhooks/${webhook.id}`,
        { method: "DELETE" }
      );
      await onRefresh();
    });
  }

  return (
    <div className="rounded-md border border-border bg-background/60 p-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Send className="h-3 w-3 shrink-0 text-muted-foreground" />
            <code className="break-all font-mono text-[11px] text-foreground">
              {webhook.url}
            </code>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {(webhook.events.includes("*")
              ? ["* all events"]
              : webhook.events
            ).map((ev) => (
              <Badge key={ev} variant="muted" className="font-mono text-[10px]">
                {ev}
              </Badge>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {webhook.last_delivered_at
              ? `Last delivery ${formatDateTime(webhook.last_delivered_at)} · HTTP ${webhook.last_status ?? "—"}`
              : "No deliveries yet"}
            {webhook.description ? ` · ${webhook.description}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Switch
            checked={webhook.enabled}
            disabled={busy !== null}
            aria-label="Enable webhook"
            onCheckedChange={(checked) => void toggleEnabled(checked)}
          />
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            aria-label="Remove webhook"
            disabled={busy !== null}
            onClick={() => void remove()}
          >
            {busy === "delete" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            )}
          </Button>
        </div>
      </div>
      {error ? <p className="mt-1.5 text-[11px] text-destructive">{error}</p> : null}
    </div>
  );
}

function AddWebhookForm({
  projectId,
  onAdded,
}: {
  projectId: string;
  onAdded: (result: { signing_secret: string }) => Promise<void>;
}) {
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [secret, setSecret] = useState("");
  const [events, setEvents] = useState<string[]>(["*"]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await apiRequest<{
        project: SanitizedProject;
        signing_secret: string;
      }>(`/api/integrations/projects/${projectId}/webhooks`, {
        method: "POST",
        body: JSON.stringify({
          url: url.trim(),
          events,
          ...(description.trim() ? { description: description.trim() } : {}),
          ...(secret.trim() ? { secret: secret.trim() } : {}),
        }),
      });
      setUrl("");
      setDescription("");
      setSecret("");
      setEvents(["*"]);
      await onAdded({ signing_secret: result.signing_secret });
    } catch (err) {
      setError(errorMessage(err, "Failed to add webhook."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-2.5 rounded-md border border-primary/30 bg-primary/5 p-3"
    >
      <div className="space-y-1">
        <Label htmlFor={`add-wh-url-${projectId}`} className="text-xs">
          Webhook URL
        </Label>
        <Input
          id={`add-wh-url-${projectId}`}
          required
          placeholder="https://your-app.example.com/webhooks/innet"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`add-wh-desc-${projectId}`} className="text-xs">
            Description (optional)
          </Label>
          <Input
            id={`add-wh-desc-${projectId}`}
            placeholder="Production events"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`add-wh-secret-${projectId}`} className="text-xs">
            Signing secret (optional)
          </Label>
          <Input
            id={`add-wh-secret-${projectId}`}
            type="password"
            autoComplete="off"
            placeholder="Auto-generated if blank"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-foreground">Events</p>
        <EventPicker
          selected={events}
          onChange={setEvents}
          idPrefix={`add-wh-events-${projectId}`}
        />
      </div>
      {error ? (
        <p className="text-[11px] text-destructive">{error}</p>
      ) : null}
      <Button type="submit" size="sm" disabled={submitting}>
        {submitting ? (
          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
        ) : (
          <Plus className="mr-1.5 h-3.5 w-3.5" />
        )}
        Add outbound webhook
      </Button>
    </form>
  );
}

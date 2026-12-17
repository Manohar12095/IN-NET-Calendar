"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  Mail,
  Pencil,
  Play,
  RefreshCw,
  Send,
  Trash2,
  Unlink,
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
  PROVIDER_LABEL,
  ProviderIcon,
  SecretReveal,
  apiRequest,
  errorMessage,
  formatDateTime,
} from "@/components/integrations/shared";
import type {
  IntegrationConnection,
  ProviderMeta,
  SanitizedConnection,
} from "@/lib/integrations/types";

interface ConnectionsPanelProps {
  siteUrl: string;
  providers: ProviderMeta[];
  connections: SanitizedConnection[];
  onRefresh: () => Promise<void>;
}

interface SetupResult {
  connectionName: string;
  webhook_url?: string;
  verify_token?: string;
  signing_secret?: string;
  warning?: string;
}

function statusBadge(status: IntegrationConnection["status"], enabled: boolean) {
  if (!enabled && status !== "pending_link") {
    return (
      <Badge variant="muted" className="gap-1">
        Disabled
      </Badge>
    );
  }
  switch (status) {
    case "connected":
      return (
        <Badge
          variant="outline"
          className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
        >
          <CheckCircle2 className="h-3 w-3" /> Connected
        </Badge>
      );
    case "pending_link":
      return (
        <Badge
          variant="outline"
          className="gap-1 border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
        >
          <Link2 className="h-3 w-3" /> Waiting for chat link
        </Badge>
      );
    case "error":
      return (
        <Badge variant="destructive" className="gap-1">
          <AlertTriangle className="h-3 w-3" /> Error
        </Badge>
      );
    default:
      return <Badge variant="muted">Disabled</Badge>;
  }
}

export function ConnectionsPanel({
  siteUrl,
  providers,
  connections,
  onRefresh,
}: ConnectionsPanelProps) {
  const [formProvider, setFormProvider] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-foreground">
          Add a connection
        </h2>
        <p className="text-sm text-muted-foreground">
          Connect chat apps, email, notification channels and automation tools.
          Due reminders are delivered to every enabled connection.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {providers.map((provider) => (
          <ProviderCard
            key={provider.id}
            provider={provider}
            expanded={formProvider === provider.id}
            onToggleForm={() =>
              setFormProvider((current) =>
                current === provider.id ? null : provider.id
              )
            }
            onRefresh={onRefresh}
          />
        ))}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Your connections
            </h2>
            <p className="text-sm text-muted-foreground">
              Manage linked chats, credentials, and test deliveries.
            </p>
          </div>
          <Badge variant="muted">{connections.length} configured</Badge>
        </div>

        {connections.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-sm text-muted-foreground">
              No connections yet. Choose a provider above to get started — you
              can connect Telegram, WhatsApp, Gmail, Outlook, Slack, Discord, or
              any custom webhook.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {connections.map((connection) => (
              <ConnectionCard
                key={connection.id}
                connection={connection}
                siteUrl={siteUrl}
                onRefresh={onRefresh}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ProviderCard({
  provider,
  expanded,
  onToggleForm,
  onRefresh,
}: {
  provider: ProviderMeta;
  expanded: boolean;
  onToggleForm: () => void;
  onRefresh: () => Promise<void>;
}) {
  const [form, setForm] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [setupResult, setSetupResult] = useState<SetupResult | null>(null);
  const [showSecret, setShowSecret] = useState(false);

  function setField(key: string, value: string): void {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload: Record<string, string> = { provider: provider.id };
      const fieldsByProvider: Record<string, string[]> = {
        telegram: ["bot_token", "name"],
        whatsapp: ["phone_number_id", "access_token", "app_secret", "name"],
        slack: ["webhook_url", "name", "description"],
        discord: ["webhook_url", "name", "description"],
        webhook: ["webhook_url", "signing_secret", "name", "description"],
      };
      for (const field of fieldsByProvider[provider.id] ?? []) {
        const value = form[field]?.trim();
        if (value) payload[field] = value;
      }
      const result = await apiRequest<{
        connection: SanitizedConnection;
        webhook_url?: string;
        verify_token?: string;
        signing_secret?: string;
        warning?: string;
      }>("/api/integrations/connections", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setForm({});
      setSetupResult({
        connectionName: result.connection.name,
        webhook_url: result.webhook_url,
        verify_token: result.verify_token,
        signing_secret: result.signing_secret,
        warning: result.warning,
      });
      await onRefresh();
    } catch (err) {
      setError(errorMessage(err, "Failed to create connection."));
    } finally {
      setSubmitting(false);
    }
  }

  const isOauth = provider.setup === "oauth";
  const isChat = provider.id === "telegram" || provider.id === "whatsapp";

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ProviderIcon provider={provider.id} />
            </div>
            <div>
              <CardTitle className="text-sm">{provider.name}</CardTitle>
              <CardDescription className="text-xs">
                {provider.tagline}
              </CardDescription>
            </div>
          </div>
          {isOauth && !provider.configured ? (
            <Badge variant="muted">Needs setup</Badge>
          ) : isChat ? (
            <Badge variant="outline">Chat bot</Badge>
          ) : provider.id === "webhook" ? (
            <Badge variant="outline">Automation</Badge>
          ) : (
            <Badge variant="outline">Notifications</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {provider.description}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {provider.capabilities.map((cap) => (
            <Badge key={cap} variant="muted" className="text-[10px]">
              {cap}
            </Badge>
          ))}
        </div>

        {isOauth ? (
          <div className="mt-auto space-y-3 pt-1">
            {provider.configured ? (
              <Button asChild size="sm" className="w-full">
                <a href={`/api/integrations/oauth/${provider.id}/start`}>
                  <Mail className="mr-1.5 h-4 w-4" />
                  Connect {provider.id === "gmail" ? "Gmail" : "Outlook"}
                </a>
              </Button>
            ) : (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
                <p className="font-medium text-amber-700 dark:text-amber-400">
                  Server setup required
                </p>
                <p className="mt-1 text-muted-foreground">
                  Add {provider.missingEnv.join(" and ")} to your environment
                  (local and Vercel), then redeploy.
                </p>
                {provider.callbackUrl ? (
                  <div className="mt-2 space-y-1">
                    <p className="font-medium text-muted-foreground">
                      Authorized redirect URI:
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="min-w-0 flex-1 break-all rounded bg-background/70 px-2 py-1 font-mono text-[11px]">
                        {provider.callbackUrl}
                      </code>
                      <CopyButton value={provider.callbackUrl} label="URI" />
                    </div>
                  </div>
                ) : null}
                <p className="mt-2 text-muted-foreground">
                  {provider.id === "gmail"
                    ? "Create an OAuth client (Web application) in Google Cloud Console, enable the Gmail API, and paste the client ID/secret. Scope: gmail.send + gmail.modify."
                    : "Register an app in Microsoft Entra ID (Azure), add the redirect URI, and paste the application client ID/secret. Permissions: Mail.Send, Mail.ReadWrite, offline_access."}
                </p>
              </div>
            )}
            <p className="text-[11px] text-muted-foreground">
              After connecting: send test reminder emails, convert unread
              emails whose subject contains <strong>INNET</strong> into tasks,
              and pick up email reminders.
            </p>
          </div>
        ) : (
          <div className="mt-auto space-y-3 pt-1">
            <Button
              type="button"
              size="sm"
              variant={expanded ? "secondary" : "default"}
              className="w-full"
              onClick={onToggleForm}
            >
              {expanded ? (
                <>
                  <X className="mr-1.5 h-4 w-4" /> Close setup
                </>
              ) : (
                <>
                  <Send className="mr-1.5 h-4 w-4" /> Connect {provider.name}
                </>
              )}
            </Button>

            {expanded ? (
              <form onSubmit={handleSubmit} className="space-y-3">
                {provider.id === "telegram" ? (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="tg-token">Bot token</Label>
                      <div className="flex gap-1.5">
                        <Input
                          id="tg-token"
                          type={showSecret ? "text" : "password"}
                          required
                          autoComplete="off"
                          placeholder="123456789:AA..."
                          value={form.bot_token ?? ""}
                          onChange={(e) => setField("bot_token", e.target.value)}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={showSecret ? "Hide token" : "Show token"}
                          onClick={() => setShowSecret((v) => !v)}
                        >
                          {showSecret ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        In Telegram, open <strong>@BotFather</strong> →{" "}
                        <code>/newbot</code>, follow the prompts, and paste the
                        token here. The webhook is registered automatically.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="tg-name">Display name (optional)</Label>
                      <Input
                        id="tg-name"
                        placeholder="My calendar bot"
                        value={form.name ?? ""}
                        onChange={(e) => setField("name", e.target.value)}
                      />
                    </div>
                  </>
                ) : null}

                {provider.id === "whatsapp" ? (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="wa-phone">Phone number ID</Label>
                      <Input
                        id="wa-phone"
                        required
                        placeholder="123456789012345"
                        value={form.phone_number_id ?? ""}
                        onChange={(e) =>
                          setField("phone_number_id", e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="wa-token">Permanent access token</Label>
                      <Input
                        id="wa-token"
                        type="password"
                        required
                        autoComplete="off"
                        placeholder="EAAG..."
                        value={form.access_token ?? ""}
                        onChange={(e) => setField("access_token", e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="wa-secret">App secret</Label>
                      <Input
                        id="wa-secret"
                        type="password"
                        required
                        autoComplete="off"
                        placeholder="Meta app secret (used to verify webhooks)"
                        value={form.app_secret ?? ""}
                        onChange={(e) => setField("app_secret", e.target.value)}
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      From developers.facebook.com → your app → WhatsApp →
                      API Setup. The app secret is under App settings → Basic.
                    </p>
                    <div className="space-y-1.5">
                      <Label htmlFor="wa-name">Display name (optional)</Label>
                      <Input
                        id="wa-name"
                        value={form.name ?? ""}
                        onChange={(e) => setField("name", e.target.value)}
                      />
                    </div>
                  </>
                ) : null}

                {provider.id === "slack" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="slack-url">Incoming webhook URL</Label>
                    <Input
                      id="slack-url"
                      required
                      placeholder="https://hooks.slack.com/services/..."
                      value={form.webhook_url ?? ""}
                      onChange={(e) => setField("webhook_url", e.target.value)}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Create a Slack app → Incoming Webhooks → add a new
                      webhook to a channel, then paste the URL.
                    </p>
                  </div>
                ) : null}

                {provider.id === "discord" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="discord-url">Channel webhook URL</Label>
                    <Input
                      id="discord-url"
                      required
                      placeholder="https://discord.com/api/webhooks/..."
                      value={form.webhook_url ?? ""}
                      onChange={(e) => setField("webhook_url", e.target.value)}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Discord → Server Settings → Integrations → Webhooks → New
                      Webhook, then copy the webhook URL.
                    </p>
                  </div>
                ) : null}

                {provider.id === "webhook" ? (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="wh-url">Webhook URL</Label>
                      <Input
                        id="wh-url"
                        required
                        placeholder="https://your-automation.example.com/hook"
                        value={form.webhook_url ?? ""}
                        onChange={(e) => setField("webhook_url", e.target.value)}
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Public HTTPS endpoint. Works with n8n Webhook nodes,
                        Make.com, Home Assistant REST commands, Zapier Catch
                        Hooks, ntfy bridges and custom servers. Localhost and
                        private IPs are blocked.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="wh-secret">
                        Signing secret (optional)
                      </Label>
                      <Input
                        id="wh-secret"
                        autoComplete="off"
                        placeholder="Leave blank to auto-generate (min 16 chars if set)"
                        value={form.signing_secret ?? ""}
                        onChange={(e) =>
                          setField("signing_secret", e.target.value)
                        }
                      />
                    </div>
                  </>
                ) : null}

                {(provider.id === "slack" ||
                  provider.id === "discord" ||
                  provider.id === "webhook") && (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor={`${provider.id}-name`}>
                        Display name (optional)
                      </Label>
                      <Input
                        id={`${provider.id}-name`}
                        placeholder={provider.name}
                        value={form.name ?? ""}
                        onChange={(e) => setField("name", e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`${provider.id}-desc`}>
                        Note (optional)
                      </Label>
                      <Input
                        id={`${provider.id}-desc`}
                        placeholder="e.g. #reminders channel"
                        value={form.description ?? ""}
                        onChange={(e) => setField("description", e.target.value)}
                      />
                    </div>
                  </>
                )}

                {error ? (
                  <p
                    role="alert"
                    className="rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-xs text-destructive"
                  >
                    {error}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  size="sm"
                  className="w-full"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                      Connecting…
                    </>
                  ) : (
                    "Save connection"
                  )}
                </Button>
              </form>
            ) : null}

            {setupResult ? (
              <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium text-foreground">
                    {setupResult.connectionName} created
                  </p>
                  <button
                    type="button"
                    aria-label="Dismiss setup details"
                    className="text-muted-foreground hover:text-foreground"
                    onClick={() => setSetupResult(null)}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {setupResult.warning ? (
                  <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-700 dark:text-amber-400">
                    {setupResult.warning}
                  </p>
                ) : null}
                {setupResult.webhook_url && provider.id === "whatsapp" ? (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Callback URL (Meta → WhatsApp → Configuration)
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="min-w-0 flex-1 break-all rounded bg-background/70 px-2 py-1 font-mono text-[11px]">
                        {setupResult.webhook_url}
                      </code>
                      <CopyButton value={setupResult.webhook_url} label="URL" />
                    </div>
                  </div>
                ) : null}
                {setupResult.verify_token ? (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Verify token
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="min-w-0 flex-1 break-all rounded bg-background/70 px-2 py-1 font-mono text-[11px]">
                        {setupResult.verify_token}
                      </code>
                      <CopyButton
                        value={setupResult.verify_token}
                        label="Token"
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      In Meta: subscribe to <code>messages</code>, then
                      generate a link code on the connection card below and
                      send <code>link CODE</code> to your WhatsApp number.
                    </p>
                  </div>
                ) : null}
                {setupResult.signing_secret ? (
                  <SecretReveal
                    label="Webhook signing secret (shown once)"
                    value={setupResult.signing_secret}
                    hint="We sign each payload with X-INNET-Signature: sha256=HMAC_SHA256(secret, `${timestamp}.${body}`)."
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ConnectionCard({
  connection,
  siteUrl,
  onRefresh,
}: {
  connection: SanitizedConnection;
  siteUrl: string;
  onRefresh: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [linkCode, setLinkCode] = useState<{
    code: string;
    expires_at: string;
    instructions: string;
  } | null>(null);
  const [syncResult, setSyncResult] = useState<{
    created: number;
    titles: string[];
    errors: string[];
  } | null>(null);

  const isChat =
    connection.provider === "telegram" || connection.provider === "whatsapp";
  const isEmail =
    connection.provider === "gmail" || connection.provider === "outlook";
  const webhookUrl = `${siteUrl}/api/integrations/${connection.provider}/webhook/${connection.id}`;

  async function run(
    key: string,
    action: () => Promise<void>
  ): Promise<void> {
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
      await apiRequest(`/api/integrations/connections/${connection.id}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled: checked }),
      });
      await onRefresh();
    });
  }

  async function toggleReminders(checked: boolean): Promise<void> {
    await run("reminders", async () => {
      await apiRequest(`/api/integrations/connections/${connection.id}`, {
        method: "PATCH",
        body: JSON.stringify({ deliver_reminders: checked }),
      });
      await onRefresh();
    });
  }

  async function generateLinkCode(): Promise<void> {
    await run("link", async () => {
      const result = await apiRequest<{
        code: string;
        expires_at: string;
        instructions: string;
      }>(`/api/integrations/connections/${connection.id}/link-code`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setLinkCode(result);
      await onRefresh();
    });
  }

  async function unlink(): Promise<void> {
    if (!window.confirm("Unlink this chat? Reminders will stop until you link again.")) {
      return;
    }
    await run("unlink", async () => {
      await apiRequest(`/api/integrations/connections/${connection.id}/unlink`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setLinkCode(null);
      setNotice("Chat unlinked.");
      await onRefresh();
    });
  }

  async function sendTest(): Promise<void> {
    await run("test", async () => {
      await apiRequest(`/api/integrations/connections/${connection.id}/test`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setNotice("Test notification sent successfully.");
      await onRefresh();
    });
  }

  async function syncInbox(): Promise<void> {
    await run("sync", async () => {
      const result = await apiRequest<{
        ok: boolean;
        result: { created: number; titles: string[]; errors: string[] };
      }>(`/api/integrations/connections/${connection.id}/sync`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setSyncResult(result.result);
      setNotice(
        result.result.created > 0
          ? `Imported ${result.result.created} email${result.result.created === 1 ? "" : "s"} as tasks.`
          : "No unread INNET emails found."
      );
      await onRefresh();
    });
  }

  async function saveEdit(): Promise<void> {
    await run("save", async () => {
      const payload: Record<string, string> = {};
      const fieldsByProvider: Record<string, string[]> = {
        telegram: ["bot_token"],
        whatsapp: ["phone_number_id", "access_token", "app_secret"],
        slack: ["webhook_url"],
        discord: ["webhook_url"],
        webhook: ["webhook_url", "signing_secret"],
      };
      for (const field of fieldsByProvider[connection.provider] ?? []) {
        const value = editForm[field]?.trim();
        if (value) payload[field] = value;
      }
      if (Object.keys(payload).length === 0) {
        setEditing(false);
        return;
      }
      const result = await apiRequest<{
        connection: SanitizedConnection;
        warning?: string;
      }>(`/api/integrations/connections/${connection.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setEditForm({});
      setEditing(false);
      setNotice(
        result.warning
          ? `Credentials saved. Warning: ${result.warning}`
          : "Credentials updated."
      );
      await onRefresh();
    });
  }

  async function removeConnection(): Promise<void> {
    if (
      !window.confirm(
        `Remove “${connection.name}”? Reminders will no longer be delivered here.`
      )
    ) {
      return;
    }
    await run("delete", async () => {
      await apiRequest(`/api/integrations/connections/${connection.id}`, {
        method: "DELETE",
      });
      await onRefresh();
    });
  }

  const editFields: Array<{
    key: string;
    label: string;
    type?: string;
    placeholder: string;
  }> =
    connection.provider === "telegram"
      ? [{ key: "bot_token", label: "New bot token", type: "password", placeholder: "Leave blank to keep current token" }]
      : connection.provider === "whatsapp"
        ? [
            { key: "phone_number_id", label: "Phone number ID", placeholder: connection.config.phone_number_id || "" },
            { key: "access_token", label: "New access token", type: "password", placeholder: "Leave blank to keep current token" },
            { key: "app_secret", label: "New app secret", type: "password", placeholder: "Leave blank to keep current secret" },
          ]
        : connection.provider === "slack"
          ? [{ key: "webhook_url", label: "New Slack webhook URL", placeholder: "https://hooks.slack.com/services/..." }]
          : connection.provider === "discord"
            ? [{ key: "webhook_url", label: "New Discord webhook URL", placeholder: "https://discord.com/api/webhooks/..." }]
            : connection.provider === "webhook"
              ? [
                  { key: "webhook_url", label: "New webhook URL", placeholder: "https://..." },
                  { key: "signing_secret", label: "New signing secret", type: "password", placeholder: "Min 16 characters (optional)" },
                ]
              : [];

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ProviderIcon provider={connection.provider} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-sm">{connection.name}</CardTitle>
                {statusBadge(connection.status, connection.enabled)}
              </div>
              <CardDescription className="mt-0.5 text-xs">
                {PROVIDER_LABEL[connection.provider] ?? connection.provider}
                {connection.external_label
                  ? ` · ${connection.external_label}`
                  : connection.config.email
                    ? ` · ${connection.config.email}`
                    : connection.config.bot_username
                      ? ` · @${connection.config.bot_username}`
                      : ""}
                {connection.linked_at
                  ? ` · linked ${formatDateTime(connection.linked_at)}`
                  : ""}
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <Label htmlFor={`enabled-${connection.id}`} className="text-xs text-muted-foreground">
                Enabled
              </Label>
              <Switch
                id={`enabled-${connection.id}`}
                checked={connection.enabled}
                disabled={busy !== null}
                onCheckedChange={(checked) => void toggleEnabled(checked)}
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Remove connection"
              disabled={busy !== null}
              onClick={() => void removeConnection()}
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

      <CardContent className="space-y-3">
        {connection.last_error ? (
          <p className="flex items-start gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-xs text-destructive">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="break-words">{connection.last_error}</span>
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          {isChat ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy !== null}
                onClick={() => void generateLinkCode()}
              >
                {busy === "link" ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Link2 className="mr-1.5 h-3.5 w-3.5" />
                )}
                {connection.external_id ? "Generate re-link code" : "Generate link code"}
              </Button>
              {connection.external_id ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy !== null}
                  onClick={() => void unlink()}
                >
                  {busy === "unlink" ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Unlink className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Unlink chat
                </Button>
              ) : null}
            </>
          ) : null}

          {isEmail ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy !== null}
                onClick={() => void sendTest()}
              >
                {busy === "test" ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="mr-1.5 h-3.5 w-3.5" />
                )}
                Send test email
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy !== null}
                onClick={() => void syncInbox()}
              >
                {busy === "sync" ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                )}
                Sync INNET emails to tasks
              </Button>
              <Button asChild size="sm" variant="ghost">
                <a href={`/api/integrations/oauth/${connection.provider}/start`}>
                  Reconnect
                </a>
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy !== null}
              onClick={() => void sendTest()}
            >
              {busy === "test" ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="mr-1.5 h-3.5 w-3.5" />
              )}
              Send test
            </Button>
          )}

          {editFields.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy !== null}
              onClick={() => setEditing((v) => !v)}
            >
              {editing ? (
                <X className="mr-1.5 h-3.5 w-3.5" />
              ) : (
                <Pencil className="mr-1.5 h-3.5 w-3.5" />
              )}
              {editing ? "Cancel" : "Edit credentials"}
            </Button>
          ) : null}
        </div>

        {!isChat && connection.provider !== "webhook" ? null : (
          <div className="flex items-center gap-2">
            <Switch
              id={`reminders-${connection.id}`}
              checked={connection.deliver_reminders}
              disabled={busy !== null}
              onCheckedChange={(checked) => void toggleReminders(checked)}
            />
            <Label
              htmlFor={`reminders-${connection.id}`}
              className="text-xs text-muted-foreground"
            >
              {isEmail
                ? "Use this account for email-channel reminders"
                : "Deliver due reminders to this connection"}
            </Label>
          </div>
        )}

        {linkCode ? (
          <div className="rounded-lg border border-primary/40 bg-primary/5 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-foreground">
                One-time link code
              </p>
              <span className="text-[11px] text-muted-foreground">
                Expires {formatDateTime(linkCode.expires_at)}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code className="rounded-md bg-background px-3 py-1.5 font-mono text-lg font-semibold tracking-[0.2em] text-foreground">
                {linkCode.code}
              </code>
              <CopyButton value={linkCode.code} label="Copy code" />
              <CopyButton value={linkCode.instructions} label="Copy instructions" />
            </div>
            <p className="mt-2 whitespace-pre-line text-xs text-muted-foreground">
              {linkCode.instructions}
            </p>
          </div>
        ) : null}

        {editing ? (
          <div className="space-y-2.5 rounded-lg border border-border bg-muted/30 p-3">
            {editFields.map((field) => (
              <div key={field.key} className="space-y-1">
                <Label htmlFor={`edit-${connection.id}-${field.key}`} className="text-xs">
                  {field.label}
                </Label>
                <Input
                  id={`edit-${connection.id}-${field.key}`}
                  type={field.type ?? "text"}
                  autoComplete="off"
                  placeholder={field.placeholder}
                  value={editForm[field.key] ?? ""}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      [field.key]: e.target.value,
                    }))
                  }
                />
              </div>
            ))}
            <Button
              type="button"
              size="sm"
              disabled={busy !== null}
              onClick={() => void saveEdit()}
            >
              {busy === "save" ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : null}
              Save changes
            </Button>
          </div>
        ) : null}

        {isChat ? (
          <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {connection.provider === "telegram"
                ? "Telegram webhook"
                : "WhatsApp webhook"}
            </p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 break-all rounded bg-background/70 px-2 py-1 font-mono text-[11px]">
                {webhookUrl}
              </code>
              <CopyButton value={webhookUrl} label="URL" />
            </div>
            {connection.provider === "whatsapp" ? (
              <>
                {connection.config.display_phone_number ? (
                  <p className="text-[11px] text-muted-foreground">
                    Business number: {connection.config.display_phone_number}
                    {connection.config.verified_name
                      ? ` (${connection.config.verified_name})`
                      : ""}
                  </p>
                ) : null}
                {connection.config.verify_token ? (
                  <div className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 break-all rounded bg-background/70 px-2 py-1 font-mono text-[11px]">
                      {connection.config.verify_token}
                    </code>
                    <CopyButton
                      value={connection.config.verify_token}
                      label="Verify token"
                    />
                  </div>
                ) : null}
                <p className="text-[11px] text-muted-foreground">
                  Meta → WhatsApp → Configuration: paste the Callback URL and
                  Verify token, subscribe to <code>messages</code>, then link
                  your number with a code.
                </p>
              </>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                {connection.config.bot_username
                  ? `Chat with @${connection.config.bot_username} on Telegram. `
                  : ""}
                The webhook is registered automatically when the bot token is
                saved. If the bot was created while the app was unreachable,
                re-save the token to register it again.
              </p>
            )}
          </div>
        ) : null}

        {syncResult ? (
          <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
            <p className="font-medium text-foreground">
              Sync complete: {syncResult.created} task
              {syncResult.created === 1 ? "" : "s"} created
            </p>
            {syncResult.titles.length > 0 ? (
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
                {syncResult.titles.map((title, idx) => (
                  <li key={idx}>{title}</li>
                ))}
              </ul>
            ) : null}
            {syncResult.errors.length > 0 ? (
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-destructive">
                {syncResult.errors.map((msg, idx) => (
                  <li key={idx}>{msg}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {notice ? (
          <p className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" /> {notice}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-xs text-destructive"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
          <span>Created {formatDateTime(connection.created_at)}</span>
          <span>Last activity {formatDateTime(connection.last_event_at)}</span>
        </div>
      </CardContent>
    </Card>
  );
}

import Link from "next/link";
import { ArrowLeft, Bot, Code2, KeyRound, ShieldCheck, Terminal } from "lucide-react";
import { PublicSiteFooter } from "@/components/public/PublicSiteFooter";

const ENDPOINTS = [
  { method: "GET", path: "/api/v1/tasks", scope: "read", desc: "List tasks with optional status, urgency, search, and today_only filters." },
  { method: "POST", path: "/api/v1/tasks", scope: "create", desc: "Create a task. Supports Idempotency-Key header for safe agent retries." },
  { method: "PATCH", path: "/api/v1/tasks/:id", scope: "update", desc: "Update task title, due_at, urgency, status, tags, or description." },
  { method: "POST", path: "/api/v1/tasks/:id/complete", scope: "complete", desc: "Mark a task completed and record lifecycle + audit history." },
  { method: "DELETE", path: "/api/v1/tasks/:id", scope: "delete", desc: "Soft-delete a task to 30-day Trash." },
  { method: "GET", path: "/api/v1/events", scope: "read", desc: "Expand recurring events inside [start, end]." },
  { method: "POST", path: "/api/v1/events", scope: "create", desc: "Create an event or recurring series (supports Idempotency-Key)." },
  { method: "PATCH", path: "/api/v1/events/:id", scope: "update", desc: "Edit an event series." },
  { method: "DELETE", path: "/api/v1/events/:id", scope: "delete", desc: "Soft-delete series or skip a single occurrence." },
  { method: "GET / POST", path: "/api/v1/reminders", scope: "read / create", desc: "List or schedule push, email, or in-app reminders." },
  { method: "PATCH / DELETE", path: "/api/v1/reminders/:id", scope: "update / delete", desc: "Snooze, edit, or soft-delete a reminder." },
  { method: "GET", path: "/api/v1/calendar", scope: "read", desc: "Combined calendar payload (events + dated tasks in window)." },
  { method: "GET", path: "/api/v1/search?q=...", scope: "read", desc: "Search tasks, events, categories, and reminders." },
  { method: "POST", path: "/api/mcp", scope: "per-tool", desc: "Remote Model Context Protocol (MCP) Streamable HTTP server." },
];

export default function ApiDocsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <div className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-6 py-10">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <Link
              href="/settings"
              prefetch={false}
              className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Workspace
            </Link>
            <h1 className="text-3xl font-bold tracking-tight">
              IN NET Calendar Developer &amp; Agent API
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              OpenAPI v3.1 specification + Remote MCP Server for external AI agents, scripts, and automations.
            </p>
          </div>
          <a
            href="/api/v1/openapi.json"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted"
          >
            <Code2 className="h-4 w-4" />
            Download openapi.json
          </a>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card p-4">
            <KeyRound className="h-5 w-5 text-accent" />
            <h2 className="mt-2 text-sm font-semibold">Bearer Argon2id Keys</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Pass <code className="font-mono">Authorization: Bearer innet_sk_...</code>. Keys use scoped read/create/update/complete/delete permissions.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <ShieldCheck className="h-5 w-5 text-emerald-500" />
            <h2 className="mt-2 text-sm font-semibold">Unlinked = 403</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Self-registered agents always get <code className="font-mono">403 Forbidden</code> until explicitly linked by a human owner in Settings.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <Bot className="h-5 w-5 text-primary" />
            <h2 className="mt-2 text-sm font-semibold">Remote MCP Ready</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Point any Streamable HTTP MCP client at <code className="font-mono">/api/mcp</code> with your Bearer API key.
            </p>
          </div>
        </div>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Terminal className="h-4 w-4 text-accent" />
            Quick Start Example
          </div>
          <pre className="overflow-x-auto rounded-xl bg-muted/60 p-4 font-mono text-xs leading-relaxed">
{`curl -X POST https://your-domain/api/v1/tasks \\
  -H "Authorization: Bearer innet_sk_xxxxxxxxxxxx_secret" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: sync-batch-001" \\
  -d '{"title": "Prepare sprint review", "urgency": "high"}'`}
          </pre>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Code2 className="h-4 w-4 text-accent" />
            Connected Projects (Inbound Webhook &amp; Outbound Events)
          </div>
          <p className="text-xs text-muted-foreground">
            Create a project in <Link href="/integrations" prefetch={false} className="font-medium underline underline-offset-2">Integrations</Link> to get a scoped API key, an inbound webhook URL, and signed outbound webhooks for task/event/reminder events.
          </p>
          <pre className="overflow-x-auto rounded-xl bg-muted/60 p-4 font-mono text-xs leading-relaxed">
{`# Natural language or structured action to your project's inbound URL
curl -X POST https://your-domain/api/inbound/<userId>/<inbound_token> \\
  -H "Content-Type: application/json" \\
  -d '{"text": "remind me to call Alex at 5pm !high #work"}'

curl -X POST https://your-domain/api/inbound/<userId>/<inbound_token> \\
  -H "Content-Type: application/json" \\
  -d '{"action": "create_task", "title": "Pay rent", "due_at": "tomorrow 9am"}'`}
          </pre>
          <p className="text-xs text-muted-foreground">
            Outbound deliveries include <code className="font-mono">X-INNET-Event</code>,{" "}
            <code className="font-mono">X-INNET-Delivery</code>,{" "}
            <code className="font-mono">X-INNET-Timestamp</code> and{" "}
            <code className="font-mono">X-INNET-Signature: sha256=HMAC_SHA256(secret, &quot;$&#123;timestamp&#125;.$&#123;rawBody&#125;&quot;)</code>.
            Telegram, WhatsApp, Gmail, Outlook, Slack, Discord and custom automation connections are managed on the same page.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Endpoints &amp; Scopes</h2>
          <div className="overflow-hidden rounded-2xl border border-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Method</th>
                  <th className="px-4 py-3 font-medium">Path</th>
                  <th className="px-4 py-3 font-medium">Scope</th>
                  <th className="px-4 py-3 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {ENDPOINTS.map((ep) => (
                  <tr key={`${ep.method}:${ep.path}`}>
                    <td className="px-4 py-3 font-mono font-semibold">{ep.method}</td>
                    <td className="px-4 py-3 font-mono">{ep.path}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px]">
                        {ep.scope}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{ep.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <PublicSiteFooter />
    </div>
  );
}

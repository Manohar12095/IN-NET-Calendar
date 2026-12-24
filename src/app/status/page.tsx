import type { Metadata } from "next";
import Link from "next/link";
import { Activity, AlertTriangle, CheckCircle2, Database, ShieldCheck } from "lucide-react";
import { PublicSiteHeader } from "@/components/public/PublicSiteHeader";
import { PublicSiteFooter } from "@/components/public/PublicSiteFooter";
import { getServiceHealth } from "@/lib/health/status";
import { SUPPORT_EMAIL } from "@/lib/commercial/legal";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Service Status",
  description:
    "Live operational status of IN NET Calendar application and database availability.",
};

function statusCopy(status: "operational" | "degraded" | "outage"): {
  label: string;
  detail: string;
  className: string;
} {
  if (status === "operational") {
    return {
      label: "All systems operational",
      detail: "The application and database are responding normally.",
      className:
        "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    };
  }
  if (status === "degraded") {
    return {
      label: "Service configuration incomplete",
      detail:
        "The status endpoint is responding, but one or more production dependencies are not configured in this environment.",
      className:
        "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
    };
  }
  return {
    label: "Service disruption detected",
    detail:
      "The database health check failed. Core features may be unavailable until service is restored.",
    className:
      "border-destructive/40 bg-destructive/10 text-destructive",
  };
}

export default async function StatusPage() {
  const health = await getServiceHealth();
  const overall = statusCopy(health.status);

  const checks = [
    {
      icon: Database,
      label: "Application database",
      value:
        health.checks.database === "ok"
          ? "Operational"
          : health.checks.database === "unconfigured"
            ? "Not configured"
            : "Error detected",
      ok: health.checks.database === "ok",
    },
    {
      icon: Activity,
      label: "Rate limiting",
      value:
        health.checks.rateLimiting === "upstash"
          ? "Distributed (Upstash Redis)"
          : "In-memory fallback active",
      ok: health.checks.rateLimiting === "upstash",
    },
    {
      icon: ShieldCheck,
      label: "Error monitoring",
      value:
        health.checks.errorMonitoring === "enabled"
          ? "Sentry monitoring enabled"
          : "Sentry not configured",
      ok: health.checks.errorMonitoring === "enabled",
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicSiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-12 sm:px-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Service Status</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live health check from the production application. Last checked{" "}
            {new Date(health.timestamp).toUTCString()}.
          </p>
        </div>

        <div className={`rounded-2xl border p-6 ${overall.className}`}>
          <div className="flex items-start gap-3">
            {health.status === "operational" ? (
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0" />
            )}
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">{overall.label}</h2>
              <p className="text-sm opacity-90">{overall.detail}</p>
              <p className="text-xs opacity-80">
                Service version: {health.version} · Environment: {health.environment}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {checks.map((check) => (
            <div
              key={check.label}
              className="rounded-xl border border-border bg-card p-4 space-y-2"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <check.icon className="h-4 w-4 text-primary" />
                {check.label}
              </div>
              <p className="text-xs text-muted-foreground">{check.value}</p>
              <span
                className={
                  check.ok
                    ? "inline-flex rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300"
                    : "inline-flex rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300"
                }
              >
                {check.ok ? "Healthy" : "Needs attention"}
              </span>
            </div>
          ))}
        </div>

        <section className="rounded-2xl border border-border bg-card p-6 space-y-3 text-xs leading-relaxed text-muted-foreground">
          <h2 className="text-sm font-semibold text-foreground">
            Reporting an incident
          </h2>
          <p>
            If you are experiencing an issue not reflected here, email{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-medium text-primary underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>{" "}
            with the time, page or API endpoint, and a short description. Priority
            and response targets are listed in our{" "}
            <Link
              href="/support"
              className="font-medium text-primary underline underline-offset-2"
            >
              Support &amp; SLA policy
            </Link>
            .
          </p>
          <p>
            This page reads the same live check used by{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono">/api/health</code>.
            It is an operational signal, not a contractual uptime report.
          </p>
        </section>
      </main>
      <PublicSiteFooter />
    </div>
  );
}

import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getRateLimitBackend } from "@/lib/security/distributed-rate-limit";

export type ServiceStatus = "operational" | "degraded" | "outage";

export interface ServiceHealth {
  ok: boolean;
  status: ServiceStatus;
  service: string;
  version: string;
  environment: string;
  timestamp: string;
  checks: {
    database: "ok" | "error" | "unconfigured";
    rateLimiting: "upstash" | "memory";
    errorMonitoring: "enabled" | "disabled";
  };
}

async function checkDatabase(): Promise<"ok" | "error" | "unconfigured"> {
  if (!isSupabaseConfigured()) return "unconfigured";
  try {
    const admin = createSupabaseAdminClient();
    const { error } = await admin
      .from("system_settings")
      .select("global_calendar_version")
      .limit(1);
    return error ? "error" : "ok";
  } catch {
    return "error";
  }
}

export async function getServiceHealth(): Promise<ServiceHealth> {
  const database = await checkDatabase();
  const rateLimiting = getRateLimitBackend();
  const errorMonitoring =
    process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN
      ? "enabled"
      : "disabled";

  const status: ServiceStatus =
    database === "error"
      ? "outage"
      : database === "unconfigured"
        ? "degraded"
        : "operational";

  return {
    ok: database !== "error",
    status,
    service: "in-net-calendar",
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "unknown",
    timestamp: new Date().toISOString(),
    checks: {
      database,
      rateLimiting,
      errorMonitoring,
    },
  };
}

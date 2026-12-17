import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  mapAuditEntryToProjectEvent,
  scheduleProjectEvent,
} from "@/lib/integrations/outbound";
import type { Database, Json } from "@/types/database";

export type ActorType =
  | "human_ui"
  | "ai_chat"
  | "api_key"
  | "mcp"
  | "integration"
  | "system_cron";

export interface ActorContext {
  userId: string;
  actor: ActorType;
  apiKeyId?: string | null;
  timezone?: string;
}

export type PlanningDb = SupabaseClient<Database>;

export interface AuditWriteInput {
  entityType: "task" | "event" | "reminder" | "category";
  entityId: string;
  action: "create" | "update" | "complete" | "delete" | "restore" | "undo";
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

function hasServiceSecretConfigured(): boolean {
  const key = (
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  )?.trim();
  return Boolean(
    key &&
      key !== "your-supabase-service-role-key" &&
      key !== "your-supabase-secret-key"
  );
}

export async function recordAuditLog(
  ctx: ActorContext,
  entry: AuditWriteInput
): Promise<string | null> {
  const mustPersist =
    ctx.actor === "ai_chat" || ctx.actor === "api_key" || ctx.actor === "mcp";

  if (!hasServiceSecretConfigured()) {
    if (mustPersist) {
      throw new Error(
        "SUPABASE_SECRET_KEY is required to record audit_log before AI/API mutations complete."
      );
    }
    return null;
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("audit_log")
    .insert({
      user_id: ctx.userId,
      actor: ctx.actor,
      api_key_id: ctx.apiKeyId ?? null,
      entity_type: entry.entityType,
      entity_id: entry.entityId,
      action: entry.action,
      before: (entry.before as Json | null) ?? null,
      after: (entry.after as Json | null) ?? null,
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(
      `Audit log write failed: ${error?.message ?? "unknown error"}`
    );
  }

  // Notify connected projects (outbound webhooks) about domain mutations.
  const mapped = mapAuditEntryToProjectEvent(entry);
  if (mapped) {
    scheduleProjectEvent(ctx.userId, mapped.event, {
      ...mapped.data,
      audit_log_id: data.id,
      actor: ctx.actor,
    });
  }

  return data.id;
}

export async function getUserTimezone(
  db: PlanningDb,
  ctx: ActorContext
): Promise<string> {
  if (ctx.timezone) return ctx.timezone;
  const { data } = await db
    .from("profiles")
    .select("timezone")
    .eq("id", ctx.userId)
    .maybeSingle();
  return data?.timezone ?? "UTC";
}

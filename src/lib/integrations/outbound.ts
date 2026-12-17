import crypto from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { AuditWriteInput } from "@/lib/operations/audit";
import {
  nowIso,
  pushActivity,
  loadHubState,
  saveHubState,
} from "@/lib/integrations/store";
import {
  decryptJson,
  encryptJson,
  signWebhookBody,
} from "@/lib/integrations/crypto";
import type { ProjectEventType } from "@/lib/integrations/types";

interface DeliveryResult {
  webhookId: string;
  projectId: string;
  projectName: string;
  url: string;
  ok: boolean;
  status: number | null;
  error: string | null;
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "webhook";
  }
}

export async function deliverWebhook(params: {
  url: string;
  secret: string;
  event: string;
  data: Record<string, unknown>;
  timeoutMs?: number;
}): Promise<{ ok: boolean; status: number | null; error: string | null }> {
  const deliveryId = crypto.randomUUID();
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const body = JSON.stringify({
    event: params.event,
    delivery_id: deliveryId,
    created_at: nowIso(),
    data: params.data,
  });
  const signature = signWebhookBody(params.secret, timestamp, body);

  try {
    const res = await fetch(params.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "INNET-Calendar-Webhook/1.0",
        "X-INNET-Event": params.event,
        "X-INNET-Delivery": deliveryId,
        "X-INNET-Timestamp": timestamp,
        "X-INNET-Signature": signature,
      },
      body,
      signal: AbortSignal.timeout(params.timeoutMs ?? 6000),
    });
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      error:
        res.status >= 200 && res.status < 300
          ? null
          : `Endpoint responded with HTTP ${res.status}`,
    };
  } catch (error) {
    return {
      ok: false,
      status: null,
      error: error instanceof Error ? error.message : "Webhook request failed",
    };
  }
}

/**
 * Fan out a domain event to every outbound webhook registered by the user's
 * connected projects. Delivery failures never break the originating mutation.
 */
export async function emitProjectEvent(
  userId: string,
  event: ProjectEventType,
  data: Record<string, unknown>
): Promise<{ delivered: number; failed: number }> {
  try {
    const admin = createSupabaseAdminClient();
    const initialState = await loadHubState(admin, userId);
    const targets: Array<{
      projectId: string;
      projectName: string;
      webhookId: string;
      url: string;
      secret: string;
    }> = [];

    for (const project of initialState.projects) {
      if (!project.enabled) continue;
      for (const webhook of project.webhooks) {
        if (!webhook.enabled) continue;
        const subscribed =
          webhook.events.includes("*") || webhook.events.includes(event);
        if (!subscribed) continue;
        const secret =
          decryptJson<{ secret?: string }>(webhook.secret_enc)?.secret ?? "";
        targets.push({
          projectId: project.id,
          projectName: project.name,
          webhookId: webhook.id,
          url: webhook.url,
          secret,
        });
      }
    }

    if (targets.length === 0) return { delivered: 0, failed: 0 };

    const results: DeliveryResult[] = [];
    for (const target of targets) {
      const result = await deliverWebhook({
        url: target.url,
        secret: target.secret,
        event,
        data,
      });
      results.push({
        ...target,
        ok: result.ok,
        status: result.status,
        error: result.error,
      });
    }

    // Re-load state so concurrent changes are not clobbered before recording results.
    const latest = await loadHubState(admin, userId);
    const deliveredAt = nowIso();
    for (const result of results) {
      const project = latest.projects.find((p) => p.id === result.projectId);
      const webhook = project?.webhooks.find((w) => w.id === result.webhookId);
      if (webhook) {
        webhook.last_status = result.status;
        webhook.last_delivered_at = deliveredAt;
      }
      pushActivity(latest, {
        type: "outbound",
        provider: result.projectName,
        summary: `${event} → ${hostOf(result.url)}`,
        detail: result.ok
          ? `HTTP ${result.status ?? 200}`
          : (result.error ?? "Delivery failed"),
        status: result.ok ? "ok" : "error",
      });
    }
    await saveHubState(admin, userId, latest);

    return {
      delivered: results.filter((r) => r.ok).length,
      failed: results.filter((r) => !r.ok).length,
    };
  } catch (error) {
    console.error("Project webhook dispatch failed:", error);
    return { delivered: 0, failed: 0 };
  }
}

/**
 * Fire-and-forget dispatch that keeps the response fast. Uses Next's `after`
 * when running inside a request scope so serverless functions don't terminate
 * before deliveries finish; falls back to a detached promise in other contexts.
 */
export function scheduleProjectEvent(
  userId: string,
  event: ProjectEventType,
  data: Record<string, unknown>
): void {
  const run = (): void => {
    void emitProjectEvent(userId, event, data).catch((error) => {
      console.error("Scheduled project event dispatch failed:", error);
    });
  };
  try {
    void import("next/server")
      .then(({ after }) => {
        try {
          after(run);
        } catch {
          run();
        }
      })
      .catch(run);
  } catch {
    run();
  }
}

/** Map an audit log write to an outbound project event, if subscribed type. */
export function mapAuditEntryToProjectEvent(entry: AuditWriteInput): {
  event: ProjectEventType;
  data: Record<string, unknown>;
} | null {
  const snapshot = (entry.after ?? entry.before) as Record<
    string,
    unknown
  > | null;

  if (entry.entityType === "task") {
    if (entry.action === "create") {
      return { event: "task.created", data: { task: entry.after } };
    }
    if (entry.action === "delete") {
      return { event: "task.deleted", data: { task: snapshot } };
    }
    if (entry.action === "restore") {
      return { event: "task.updated", data: { task: entry.after } };
    }
    if (entry.action === "complete") {
      return { event: "task.completed", data: { task: entry.after } };
    }
    if (entry.action === "update") {
      const wasCompleted = entry.before?.status === "completed";
      const isCompleted = entry.after?.status === "completed";
      if (!wasCompleted && isCompleted) {
        return { event: "task.completed", data: { task: entry.after } };
      }
      return { event: "task.updated", data: { task: entry.after } };
    }
    return null;
  }

  if (entry.entityType === "event") {
    if (entry.action === "create") {
      return { event: "event.created", data: { event: entry.after } };
    }
    if (entry.action === "delete") {
      return { event: "event.deleted", data: { event: snapshot } };
    }
    if (entry.action === "update" || entry.action === "restore") {
      return { event: "event.updated", data: { event: entry.after } };
    }
    return null;
  }

  if (entry.entityType === "reminder") {
    if (entry.action === "create") {
      return { event: "reminder.created", data: { reminder: entry.after } };
    }
    if (entry.action === "delete") {
      return { event: "reminder.deleted", data: { reminder: snapshot } };
    }
    if (entry.action === "update" || entry.action === "restore") {
      return { event: "reminder.updated", data: { reminder: entry.after } };
    }
  }

  return null;
}

export { encryptJson };

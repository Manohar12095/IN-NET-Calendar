import { decryptJson } from "@/lib/integrations/crypto";
import { deliverWebhook } from "@/lib/integrations/outbound";
import { getProjectOrThrow } from "@/lib/integrations/projects";
import {
  loadHubState,
  nowIso,
  pushActivity,
  saveHubState,
} from "@/lib/integrations/store";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
} from "@/lib/security/route-helper";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "webhook";
  }
}

/** Send a `project.ping` event to every enabled outbound webhook. */
export async function POST(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const auth = await requireHumanJsonMutation(request, "integrations:projects:ping", 20);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx } = auth.value;
    const { id } = await context.params;
    const state = await loadHubState(db, ctx.userId);

    let project;
    try {
      project = await getProjectOrThrow(state, id);
    } catch {
      return noStoreJson({ error: "Project not found" }, { status: 404 });
    }

    const targets = project.webhooks.filter((w) => w.enabled);
    if (targets.length === 0) {
      return noStoreJson(
        { error: "This project has no enabled outbound webhooks." },
        { status: 400 }
      );
    }

    const results: Array<{
      webhook_id: string;
      host: string;
      ok: boolean;
      status: number | null;
      error: string | null;
    }> = [];

    for (const webhook of targets) {
      const secret = decryptJson<{ secret?: string }>(webhook.secret_enc)?.secret ?? "";
      const delivery = await deliverWebhook({
        url: webhook.url,
        secret,
        event: "project.ping",
        data: {
          project: { id: project.id, name: project.name },
          message: "Ping from IN NET Calendar",
          time: nowIso(),
        },
      });
      results.push({
        webhook_id: webhook.id,
        host: hostOf(webhook.url),
        ok: delivery.ok,
        status: delivery.status,
        error: delivery.error,
      });
    }

    const latest = await loadHubState(db, ctx.userId);
    const latestProject = latest.projects.find((p) => p.id === id);
    const deliveredAt = nowIso();
    for (const result of results) {
      const wh = latestProject?.webhooks.find((w) => w.id === result.webhook_id);
      if (wh) {
        wh.last_status = result.status;
        wh.last_delivered_at = deliveredAt;
      }
      pushActivity(latest, {
        type: "outbound",
        provider: project.name,
        summary: `project.ping → ${result.host}`,
        detail: result.ok
          ? `HTTP ${result.status ?? 200}`
          : (result.error ?? "Delivery failed"),
        status: result.ok ? "ok" : "error",
      });
    }
    await saveHubState(db, ctx.userId, latest);

    return noStoreJson({
      ok: results.every((r) => r.ok),
      results,
    });
  } catch (err) {
    return handleOperationError(err, "Failed to send project ping.");
  }
}

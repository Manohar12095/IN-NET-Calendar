import { getSiteUrl } from "@/lib/integrations/catalog";
import { deliverToConnection } from "@/lib/integrations/notify";
import {
  findConnection,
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

export async function POST(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const auth = await requireHumanJsonMutation(request, "integrations:test", 20);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx } = auth.value;
    const { id } = await context.params;
    const siteUrl = getSiteUrl(new URL(request.url).origin);

    const state = await loadHubState(db, ctx.userId);
    const connection = findConnection(state, id);
    if (!connection) {
      return noStoreJson({ error: "Connection not found" }, { status: 404 });
    }

    let ok = true;
    let errorMessage: string | null = null;
    try {
      await deliverToConnection({
        db,
        userId: ctx.userId,
        connection,
        payload: {
          title: "IN NET Calendar test notification",
          body: "If you can see this, your integration is working. Reminders will arrive here.",
          url: `${siteUrl}/today`,
        },
      });
    } catch (error) {
      ok = false;
      errorMessage =
        error instanceof Error ? error.message : "Test delivery failed";
    }

    const latest = await loadHubState(db, ctx.userId);
    const latestConnection = findConnection(latest, id);
    if (latestConnection) {
      latestConnection.last_event_at = nowIso();
      latestConnection.last_error = ok ? null : errorMessage;
      latestConnection.updated_at = nowIso();
    }
    pushActivity(latest, {
      type: "test",
      provider: connection.name,
      summary: "Test notification",
      detail: ok
        ? connection.provider === "whatsapp"
          ? "Accepted by WhatsApp — delivery status arrives via webhook"
          : "Delivered successfully"
        : (errorMessage ?? "Delivery failed"),
      status: ok ? "ok" : "error",
    });
    await saveHubState(db, ctx.userId, latest);

    if (!ok) {
      return noStoreJson(
        { ok: false, error: errorMessage ?? "Test delivery failed" },
        { status: 400 }
      );
    }
    return noStoreJson({ ok: true });
  } catch (err) {
    return handleOperationError(err, "Failed to send test notification.");
  }
}

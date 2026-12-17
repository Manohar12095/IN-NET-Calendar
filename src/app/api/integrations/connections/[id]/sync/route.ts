import { getUserTimezone } from "@/lib/planning-operations";
import { syncGmailToTasks, syncOutlookToTasks } from "@/lib/integrations/email";
import {
  appendActivity,
  findConnection,
  loadHubState,
  nowIso,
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

/**
 * Import unread inbox messages whose subject contains "INNET" as tasks.
 * Gmail: unread, subject:INNET, newer than 7 days.
 * Outlook: unread inbox messages filtered locally by subject.
 */
export async function POST(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const auth = await requireHumanJsonMutation(request, "integrations:sync", 12);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx } = auth.value;
    const { id } = await context.params;

    const state = await loadHubState(db, ctx.userId);
    const connection = findConnection(state, id);
    if (!connection) {
      return noStoreJson({ error: "Connection not found" }, { status: 404 });
    }
    if (connection.provider !== "gmail" && connection.provider !== "outlook") {
      return noStoreJson(
        { error: "Inbox sync is only available for Gmail and Outlook connections." },
        { status: 400 }
      );
    }
    const timezone = await getUserTimezone(db, ctx);

    let result;
    try {
      result =
        connection.provider === "gmail"
          ? await syncGmailToTasks({
              db,
              userId: ctx.userId,
              connection,
              timezone,
            })
          : await syncOutlookToTasks({
              db,
              userId: ctx.userId,
              connection,
              timezone,
            });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Inbox sync failed";

      const latest = await loadHubState(db, ctx.userId);
      const latestConnection = findConnection(latest, id);
      if (latestConnection) {
        latestConnection.last_error = message;
        latestConnection.updated_at = nowIso();
      }
      await saveHubState(db, ctx.userId, latest);
      await appendActivity(db, ctx.userId, {
        type: "sync",
        provider: connection.name,
        summary: "Inbox sync failed",
        detail: message,
        status: "error",
      });
      return noStoreJson({ error: message }, { status: 400 });
    }

    const latest = await loadHubState(db, ctx.userId);
    const latestConnection = findConnection(latest, id);
    if (latestConnection) {
      latestConnection.last_error = null;
      latestConnection.last_event_at = nowIso();
      latestConnection.updated_at = nowIso();
    }
    await saveHubState(db, ctx.userId, latest);
    await appendActivity(db, ctx.userId, {
      type: "sync",
      provider: connection.name,
      summary: `Inbox sync: ${result.created} task${result.created === 1 ? "" : "s"} created`,
      detail:
        result.titles.length > 0
          ? result.titles.join(" · ").slice(0, 1000)
          : "No unread INNET emails found.",
      status: result.errors.length > 0 ? "error" : "ok",
    });

    return noStoreJson({ ok: true, result });
  } catch (err) {
    return handleOperationError(err, "Failed to sync inbox.");
  }
}

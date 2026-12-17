import { generateLinkCodeForConnection } from "@/lib/integrations/linking";
import { findConnection, loadHubState } from "@/lib/integrations/store";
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
  const auth = await requireHumanJsonMutation(request, "integrations:link_code", 20);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx } = auth.value;
    const { id } = await context.params;

    const state = await loadHubState(db, ctx.userId);
    const connection = findConnection(state, id);
    if (!connection) {
      return noStoreJson({ error: "Connection not found" }, { status: 404 });
    }
    if (connection.provider !== "telegram" && connection.provider !== "whatsapp") {
      return noStoreJson(
        { error: "Link codes are only available for Telegram and WhatsApp connections." },
        { status: 400 }
      );
    }

    const { code, expires_at } = await generateLinkCodeForConnection({
      db,
      userId: ctx.userId,
      connectionId: id,
    });

    const instructions =
      connection.provider === "telegram"
        ? connection.config.bot_username
          ? `Open Telegram, start a chat with @${connection.config.bot_username}, and send: /start ${code}\n(Or simply send: link ${code})`
          : `Open your Telegram bot chat and send: /start ${code}`
        : `Send this WhatsApp message to your business number: link ${code}`;

    return noStoreJson({
      code,
      expires_at,
      provider: connection.provider,
      connection_id: connection.id,
      instructions,
    });
  } catch (err) {
    return handleOperationError(err, "Failed to generate a link code.");
  }
}

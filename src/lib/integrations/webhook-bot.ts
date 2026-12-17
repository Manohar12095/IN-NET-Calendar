import type { PlanningDb } from "@/lib/operations/audit";
import { executeCommand } from "@/lib/integrations/commands";
import {
  attemptLinkConnection,
  checkLinkAttempt,
} from "@/lib/integrations/linking";
import {
  appendActivity,
  findConnection,
  loadHubState,
} from "@/lib/integrations/store";

export interface InboundChatParams {
  db: PlanningDb;
  userId: string;
  connectionId: string;
  provider: "telegram" | "whatsapp";
  text: string;
  externalId: string;
  externalLabel: string | null;
}

const LINK_PROMPT =
  "This chat isn't linked yet.\n\nOpen IN NET Calendar → Integrations, generate a link code for this chat, then send it here as:\nlink CODE";

function linkedConfirmation(provider: string): string {
  return `✅ Linked! This ${provider === "telegram" ? "Telegram chat" : "WhatsApp number"} is now connected to IN NET Calendar.\n\nYou'll receive reminders here, and you can add tasks or ask about your day any time.\n\nSend \`help\` to see everything I can do.`;
}

/**
 * Shared inbound chat handler for Telegram and WhatsApp webhooks. Handles chat
 * linking and command execution, returning the reply text to send back.
 */
export async function processInboundChat(
  params: InboundChatParams
): Promise<{ reply: string; linked?: boolean } | null> {
  const text = params.text.trim().slice(0, 4000);
  if (!text) return null;

  const state = await loadHubState(params.db, params.userId);
  const connection = findConnection(state, params.connectionId);
  if (!connection) return null;

  // 1. Link attempts always take priority (also allows re-linking a chat
  //    after generating a fresh code from the Integrations page).
  const attempt = checkLinkAttempt(connection, text);
  if (attempt.status === "linked") {
    const linked = await attemptLinkConnection({
      db: params.db,
      userId: params.userId,
      connectionId: params.connectionId,
      text,
      externalId: params.externalId,
      externalLabel: params.externalLabel,
    });
    if (linked.status === "linked") {
      return { reply: linkedConfirmation(params.provider), linked: true };
    }
    if (linked.status === "expired") {
      return {
        reply:
          "That link code has expired. Generate a new code in IN NET Calendar → Integrations and try again.",
      };
    }
    return {
      reply:
        "That link code is invalid. Generate a new code in IN NET Calendar → Integrations and send it here.",
    };
  }
  if (attempt.status === "expired") {
    return {
      reply:
        "That link code has expired. Generate a new code in IN NET Calendar → Integrations and try again.",
    };
  }
  if (attempt.status === "invalid") {
    return {
      reply:
        "That link code is invalid. Generate a new code in IN NET Calendar → Integrations and send it here.",
    };
  }

  // 2. Commands require a linked chat that matches the linked external id.
  const fresh = await loadHubState(params.db, params.userId);
  const freshConnection = findConnection(fresh, params.connectionId);
  if (
    !freshConnection ||
    !freshConnection.external_id ||
    freshConnection.status === "pending_link"
  ) {
    return { reply: LINK_PROMPT };
  }
  if (freshConnection.external_id !== params.externalId) {
    return {
      reply:
        "This chat isn't the one linked to that IN NET Calendar account.\n\nOpen IN NET Calendar → Integrations, generate a new link code and send it here to switch chats.",
    };
  }
  if (!freshConnection.enabled) {
    return {
      reply:
        "This integration is currently disabled. Enable it in IN NET Calendar → Integrations to resume.",
    };
  }

  const result = await executeCommand({
    db: params.db,
    userId: params.userId,
    text,
  });

  await appendActivity(params.db, params.userId, {
    type: "inbound",
    provider: freshConnection.name,
    summary: `Inbound ${params.provider} message`,
    detail: `“${text.slice(0, 140)}” → ${result.action ?? (result.ok ? "reply" : "error")}`,
    status: result.ok ? "ok" : "error",
  });

  return { reply: result.text };
}

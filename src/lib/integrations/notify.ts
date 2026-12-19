import type { PlanningDb } from "@/lib/operations/audit";
import {
  decryptConnectionSecrets,
  findConnection,
  loadHubState,
  nowIso,
  pushActivity,
  saveHubState,
} from "@/lib/integrations/store";
import { isSafeWebhookUrl, signWebhookBody } from "@/lib/integrations/crypto";
import { sendTelegramMessage } from "@/lib/integrations/telegram";
import { sendWhatsAppMessage } from "@/lib/integrations/whatsapp";
import { sendGmailEmail, sendOutlookEmail } from "@/lib/integrations/email";
import type {
  IntegrationConnection,
  ReminderNotificationPayload,
} from "@/lib/integrations/types";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function postJson(params: {
  url: string;
  body: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
}): Promise<Response> {
  return fetch(params.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "INNET-Calendar/1.0",
      ...(params.headers ?? {}),
    },
    body: params.body,
    signal: AbortSignal.timeout(params.timeoutMs ?? 8000),
  });
}

/** Deliver a notification payload through one specific connection. */
export async function deliverToConnection(params: {
  db: PlanningDb;
  userId: string;
  connection: IntegrationConnection;
  payload: ReminderNotificationPayload;
}): Promise<void> {
  const { connection, payload } = params;
  const secrets = decryptConnectionSecrets(connection);
  const text = `${payload.title}\n${payload.body}`.trim();

  switch (connection.provider) {
    case "telegram": {
      const botToken = typeof secrets.bot_token === "string" ? secrets.bot_token : "";
      if (!botToken) throw new Error("Telegram bot token is missing.");
      if (!connection.external_id) {
        throw new Error(
          "Telegram chat is not linked yet. Generate a link code and send it to your bot."
        );
      }
      await sendTelegramMessage(botToken, connection.external_id, text);
      return;
    }
    case "whatsapp": {
      const accessToken =
        typeof secrets.access_token === "string" ? secrets.access_token : "";
      const phoneNumberId = connection.config.phone_number_id ?? "";
      if (!accessToken || !phoneNumberId) {
        throw new Error("WhatsApp credentials are incomplete.");
      }
      if (!connection.external_id) {
        throw new Error(
          "WhatsApp number is not linked yet. Generate a link code and message it to your business number."
        );
      }
      await sendWhatsAppMessage({
        phoneNumberId,
        accessToken,
        to: connection.external_id,
        text,
      });
      return;
    }
    case "slack": {
      const webhookUrl =
        typeof secrets.webhook_url === "string" ? secrets.webhook_url : "";
      if (!webhookUrl) throw new Error("Slack webhook URL is missing.");
      const res = await postJson({
        url: webhookUrl,
        body: JSON.stringify({
          text: `⏰ *${payload.title}*\n${payload.body}${
            payload.url ? `\n${payload.url}` : ""
          }`,
        }),
      });
      if (!res.ok) {
        throw new Error(`Slack webhook responded with HTTP ${res.status}`);
      }
      return;
    }
    case "discord": {
      const webhookUrl =
        typeof secrets.webhook_url === "string" ? secrets.webhook_url : "";
      if (!webhookUrl) throw new Error("Discord webhook URL is missing.");
      const res = await postJson({
        url: webhookUrl,
        body: JSON.stringify({
          username: "IN NET Calendar",
          content: `⏰ **${payload.title}**\n${payload.body}${
            payload.url ? `\n${payload.url}` : ""
          }`.slice(0, 1900),
        }),
      });
      if (!res.ok) {
        throw new Error(`Discord webhook responded with HTTP ${res.status}`);
      }
      return;
    }
    case "webhook": {
      const url = typeof secrets.url === "string" ? secrets.url : "";
      if (!url) throw new Error("Webhook URL is missing.");
      if (!isSafeWebhookUrl(url)) {
        throw new Error("Webhook URL is not allowed.");
      }
      const secret = typeof secrets.secret === "string" ? secrets.secret : "";
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const body = JSON.stringify({
        source: "in-net-calendar",
        event: "reminder",
        title: payload.title,
        body: payload.body,
        url: payload.url ?? null,
        timestamp: nowIso(),
      });
      const headers: Record<string, string> = {
        ...(secrets.headers && typeof secrets.headers === "object"
          ? (secrets.headers as Record<string, string>)
          : {}),
        "X-INNET-Event": "reminder",
        "X-INNET-Timestamp": timestamp,
      };
      if (secret) {
        headers["X-INNET-Signature"] = signWebhookBody(secret, timestamp, body);
      }
      const res = await postJson({ url, body, headers });
      if (!res.ok) {
        throw new Error(`Webhook responded with HTTP ${res.status}`);
      }
      return;
    }
    case "gmail": {
      const targetEmail = connection.config.email;
      if (!targetEmail) throw new Error("Gmail address is missing.");
      const html = `<div style="font-family:system-ui,sans-serif;line-height:1.5"><h2 style="margin:0 0 8px">${escapeHtml(
        payload.title
      )}</h2><p style="margin:0 0 12px">${escapeHtml(payload.body)}</p>${
        payload.url
          ? `<p><a href="${escapeHtml(payload.url)}">Open IN NET Calendar</a></p>`
          : ""
      }</div>`;
      await sendGmailEmail({
        db: params.db,
        userId: params.userId,
        connection,
        to: targetEmail,
        subject: `Reminder: ${payload.title}`,
        html,
      });
      return;
    }
    case "outlook": {
      const targetEmail = connection.config.email;
      if (!targetEmail) throw new Error("Outlook address is missing.");
      const html = `<div style="font-family:system-ui,sans-serif;line-height:1.5"><h2 style="margin:0 0 8px">${escapeHtml(
        payload.title
      )}</h2><p style="margin:0 0 12px">${escapeHtml(payload.body)}</p>${
        payload.url
          ? `<p><a href="${escapeHtml(payload.url)}">Open IN NET Calendar</a></p>`
          : ""
      }</div>`;
      await sendOutlookEmail({
        db: params.db,
        userId: params.userId,
        connection,
        to: targetEmail,
        subject: `Reminder: ${payload.title}`,
        html,
      });
      return;
    }
    default:
      throw new Error(`Unsupported integration provider: ${connection.provider}`);
  }
}

export interface ReminderFanoutResult {
  delivered: number;
  emailDelivered: boolean;
  channels: string[];
  errors: Array<{ connectionId: string; provider: string; name: string; error: string }>;
}

/**
 * Deliver a due reminder to every enabled, linked integration connection.
 * Email providers (Gmail/Outlook) are only used when the reminder channel is
 * `email` (or when explicitly requested by the caller).
 */
export async function sendReminderToConnections(params: {
  db: PlanningDb;
  userId: string;
  payload: ReminderNotificationPayload;
  includeEmail: boolean;
}): Promise<ReminderFanoutResult> {
  const result: ReminderFanoutResult = {
    delivered: 0,
    emailDelivered: false,
    channels: [],
    errors: [],
  };

  const state = await loadHubState(params.db, params.userId);
  const targets = state.connections.filter((connection) => {
    if (!connection.enabled || connection.status === "disabled") return false;
    if (connection.deliver_reminders === false) return false;
    if (connection.provider === "gmail" || connection.provider === "outlook") {
      return params.includeEmail && connection.status === "connected";
    }
    if (connection.provider === "telegram" || connection.provider === "whatsapp") {
      return Boolean(connection.external_id);
    }
    return true;
  });

  if (targets.length === 0) return result;

  const outcomes: Array<{
    connectionId: string;
    provider: string;
    name: string;
    ok: boolean;
    error: string | null;
  }> = [];

  for (const connection of targets) {
    try {
      await deliverToConnection({
        db: params.db,
        userId: params.userId,
        connection,
        payload: params.payload,
      });
      outcomes.push({
        connectionId: connection.id,
        provider: connection.provider,
        name: connection.name,
        ok: true,
        error: null,
      });
    } catch (error) {
      outcomes.push({
        connectionId: connection.id,
        provider: connection.provider,
        name: connection.name,
        ok: false,
        error: error instanceof Error ? error.message : "Delivery failed",
      });
    }
  }

  const latest = await loadHubState(params.db, params.userId);
  const deliveredAt = nowIso();
  for (const outcome of outcomes) {
    const connection = findConnection(latest, outcome.connectionId);
    if (connection) {
      connection.last_event_at = deliveredAt;
      connection.last_error = outcome.ok ? null : outcome.error;
      connection.updated_at = deliveredAt;
    }
    if (outcome.ok) {
      result.delivered += 1;
      result.channels.push(outcome.provider);
      if (outcome.provider === "gmail" || outcome.provider === "outlook") {
        result.emailDelivered = true;
      }
    } else {
      result.errors.push({
        connectionId: outcome.connectionId,
        provider: outcome.provider,
        name: outcome.name,
        error: outcome.error ?? "Delivery failed",
      });
    }
    pushActivity(latest, {
      type: "outbound",
      provider: outcome.name,
      summary: `Reminder: ${params.payload.title}`,
      detail: outcome.ok
        ? outcome.provider === "whatsapp"
          ? "Accepted by WhatsApp (delivery status follows via webhook)"
          : "Delivered"
        : (outcome.error ?? "Delivery failed"),
      status: outcome.ok ? "ok" : "error",
    });
  }
  await saveHubState(params.db, params.userId, latest);

  return result;
}

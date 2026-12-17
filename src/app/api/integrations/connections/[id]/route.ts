import { z } from "zod";
import { getSiteUrl } from "@/lib/integrations/catalog";
import {
  decryptConnectionSecrets,
  encryptConnectionSecrets,
  findConnection,
  loadHubState,
  nowIso,
  pushActivity,
  sanitizeConnection,
  saveHubState,
} from "@/lib/integrations/store";
import {
  generateOpaqueToken,
  isSafeWebhookUrl,
} from "@/lib/integrations/crypto";
import {
  deleteTelegramWebhook,
  getTelegramBotInfo,
  setTelegramWebhook,
} from "@/lib/integrations/telegram";
import { getWhatsAppPhoneInfo } from "@/lib/integrations/whatsapp";
import {
  noStoreJson,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const patchSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    enabled: z.boolean().optional(),
    deliver_reminders: z.boolean().optional(),
    bot_token: z.string().trim().min(20).max(200).optional(),
    phone_number_id: z.string().trim().min(3).max(64).optional(),
    access_token: z.string().trim().min(10).max(1000).optional(),
    app_secret: z.string().trim().min(8).max(300).optional(),
    webhook_url: z.string().trim().min(10).max(1024).optional(),
    signing_secret: z.string().trim().min(16).max(128).optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update",
  });

function validateSlackUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "hooks.slack.com" ||
        parsed.hostname === "hooks.slack-gov.com")
    );
  } catch {
    return false;
  }
}

function validateDiscordUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      /(^|\.)discord(app)?\.com$/.test(parsed.hostname) &&
      parsed.pathname.startsWith("/api/webhooks/")
    );
  } catch {
    return false;
  }
}

export async function PATCH(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const auth = await requireHumanJsonMutation(request, "integrations:update", 60, 24 * 1024);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx, body } = auth.value;
    const { id } = await context.params;
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return noStoreJson(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const input = parsed.data;

    const state = await loadHubState(db, ctx.userId);
    const connection = findConnection(state, id);
    if (!connection) {
      return noStoreJson({ error: "Connection not found" }, { status: 404 });
    }

    const secrets = decryptConnectionSecrets(connection);
    const extra: Record<string, unknown> = {};

    if (input.name !== undefined) {
      const name = input.name.trim();
      const duplicate = state.connections.some(
        (c) => c.id !== connection.id && c.name.toLowerCase() === name.toLowerCase()
      );
      if (duplicate) {
        return noStoreJson(
          { error: "Another connection already uses this name." },
          { status: 400 }
        );
      }
      connection.name = name;
    }
    if (input.enabled !== undefined) {
      connection.enabled = input.enabled;
      if (connection.status === "disabled" && input.enabled) {
        connection.status = connection.external_id ? "connected" : "pending_link";
      }
    }
    if (input.deliver_reminders !== undefined) {
      connection.deliver_reminders = input.deliver_reminders;
    }

    if (connection.provider === "telegram") {
      if (input.phone_number_id || input.access_token || input.app_secret || input.webhook_url || input.signing_secret) {
        return noStoreJson(
          { error: "Only bot_token can be updated for Telegram connections." },
          { status: 400 }
        );
      }
      if (input.bot_token) {
        let botInfo: { id: number; username: string | null; first_name: string };
        try {
          botInfo = await getTelegramBotInfo(input.bot_token);
        } catch (error) {
          return noStoreJson(
            {
              error:
                error instanceof Error
                  ? error.message
                  : "Could not verify the Telegram bot token.",
            },
            { status: 400 }
          );
        }
        secrets.bot_token = input.bot_token;
        const webhookSecret =
          typeof secrets.webhook_secret === "string" && secrets.webhook_secret
            ? secrets.webhook_secret
            : generateOpaqueToken(24);
        secrets.webhook_secret = webhookSecret;
        connection.config = {
          ...connection.config,
          bot_username: botInfo.username ?? "",
          bot_id: String(botInfo.id),
        };
        const siteUrl = getSiteUrl(new URL(request.url).origin);
        const webhookUrl = `${siteUrl}/api/integrations/telegram/webhook/${connection.id}`;
        try {
          await setTelegramWebhook({
            botToken: input.bot_token,
            url: webhookUrl,
            secretToken: webhookSecret,
          });
          connection.last_error = null;
          extra.webhook_registered = true;
        } catch (error) {
          extra.webhook_registered = false;
          connection.last_error =
            error instanceof Error ? error.message : "Webhook registration failed";
          extra.warning = connection.last_error;
        }
        connection.secrets_enc = encryptConnectionSecrets(secrets);
      }
    } else if (connection.provider === "whatsapp") {
      if (input.bot_token || input.webhook_url || input.signing_secret) {
        return noStoreJson(
          {
            error:
              "Only phone_number_id, access_token and app_secret can be updated for WhatsApp connections.",
          },
          { status: 400 }
        );
      }
      if (input.phone_number_id || input.access_token || input.app_secret) {
        const phoneNumberId =
          input.phone_number_id ?? connection.config.phone_number_id ?? "";
        const accessToken =
          input.access_token ??
          (typeof secrets.access_token === "string" ? secrets.access_token : "");
        let info: { display_phone_number: string | null; verified_name: string | null };
        try {
          info = await getWhatsAppPhoneInfo({ phoneNumberId, accessToken });
        } catch (error) {
          return noStoreJson(
            {
              error:
                error instanceof Error
                  ? error.message
                  : "Could not verify the WhatsApp credentials.",
            },
            { status: 400 }
          );
        }
        connection.config = {
          ...connection.config,
          phone_number_id: phoneNumberId,
          display_phone_number: info.display_phone_number ?? "",
          verified_name: info.verified_name ?? "",
        };
        secrets.access_token = accessToken;
        if (input.app_secret) secrets.app_secret = input.app_secret;
        connection.secrets_enc = encryptConnectionSecrets(secrets);
        connection.last_error = null;
      }
    } else if (
      connection.provider === "slack" ||
      connection.provider === "discord"
    ) {
      if (input.bot_token || input.access_token || input.phone_number_id || input.app_secret || input.signing_secret) {
        return noStoreJson(
          { error: "Only webhook_url can be updated for this connection." },
          { status: 400 }
        );
      }
      if (input.webhook_url) {
        const valid =
          connection.provider === "slack"
            ? validateSlackUrl(input.webhook_url)
            : validateDiscordUrl(input.webhook_url);
        if (!valid) {
          return noStoreJson(
            {
              error:
                connection.provider === "slack"
                  ? "Provide a valid Slack incoming webhook URL (https://hooks.slack.com/...)."
                  : "Provide a valid Discord webhook URL (https://discord.com/api/webhooks/...).",
            },
            { status: 400 }
          );
        }
        secrets.webhook_url = input.webhook_url;
        connection.secrets_enc = encryptConnectionSecrets(secrets);
        connection.last_error = null;
      }
    } else if (connection.provider === "webhook") {
      if (input.bot_token || input.access_token || input.phone_number_id || input.app_secret) {
        return noStoreJson(
          { error: "Only webhook_url and signing_secret can be updated." },
          { status: 400 }
        );
      }
      if (input.webhook_url) {
        if (!isSafeWebhookUrl(input.webhook_url)) {
          return noStoreJson(
            {
              error:
                "Provide a public HTTPS webhook URL (localhost and private networks are blocked).",
            },
            { status: 400 }
          );
        }
        secrets.url = input.webhook_url;
      }
      if (input.signing_secret) {
        secrets.secret = input.signing_secret;
      }
      connection.secrets_enc = encryptConnectionSecrets(secrets);
      connection.last_error = null;
    } else {
      if (
        input.bot_token ||
        input.access_token ||
        input.phone_number_id ||
        input.app_secret ||
        input.webhook_url
      ) {
        return noStoreJson(
          {
            error:
              "Gmail/Outlook credentials are managed through OAuth. Reconnect the account to refresh access.",
          },
          { status: 400 }
        );
      }
    }

    connection.updated_at = nowIso();
    pushActivity(state, {
      type: "system",
      provider: connection.name,
      summary: "Connection updated",
      status: "info",
    });
    await saveHubState(db, ctx.userId, state);

    return noStoreJson({
      connection: sanitizeConnection(connection),
      ...extra,
    });
  } catch (err) {
    return handleOperationError(err, "Failed to update integration connection.");
  }
}

export async function DELETE(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const auth = await requireHumanSession("integrations:delete", 30);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx } = auth.value;
    const { id } = await context.params;
    const state = await loadHubState(db, ctx.userId);
    const connection = findConnection(state, id);
    if (!connection) {
      return noStoreJson({ error: "Connection not found" }, { status: 404 });
    }

    if (connection.provider === "telegram") {
      const secrets = decryptConnectionSecrets(connection);
      if (typeof secrets.bot_token === "string" && secrets.bot_token) {
        await deleteTelegramWebhook(secrets.bot_token);
      }
    }

    state.connections = state.connections.filter((c) => c.id !== id);
    pushActivity(state, {
      type: "system",
      provider: connection.name,
      summary: "Connection removed",
      status: "info",
    });
    await saveHubState(db, ctx.userId, state);

    return noStoreJson({ deleted: true, id });
  } catch (err) {
    return handleOperationError(err, "Failed to delete integration connection.");
  }
}

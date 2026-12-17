import { z } from "zod";
import { getSiteUrl } from "@/lib/integrations/catalog";
import {
  encryptConnectionSecrets,
  loadHubState,
  newId,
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
  getTelegramBotInfo,
  setTelegramWebhook,
} from "@/lib/integrations/telegram";
import { getWhatsAppPhoneInfo } from "@/lib/integrations/whatsapp";
import type {
  IntegrationConnection,
  IntegrationProvider,
} from "@/lib/integrations/types";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
} from "@/lib/security/route-helper";

export const dynamic = "force-dynamic";

const createSchema = z
  .object({
    provider: z.enum(["telegram", "whatsapp", "slack", "discord", "webhook"]),
    name: z.string().trim().min(1).max(80).optional(),
    bot_token: z.string().trim().min(20).max(200).optional(),
    phone_number_id: z.string().trim().min(3).max(64).optional(),
    access_token: z.string().trim().min(10).max(1000).optional(),
    app_secret: z.string().trim().min(8).max(300).optional(),
    webhook_url: z.string().trim().min(10).max(1024).optional(),
    signing_secret: z.string().trim().min(16).max(128).optional(),
    description: z.string().trim().max(200).optional(),
  })
  .strict();

function uniqueName(
  existing: IntegrationConnection[],
  base: string
): string {
  const trimmed = base.trim().slice(0, 72) || "Connection";
  const taken = new Set(existing.map((c) => c.name.toLowerCase()));
  if (!taken.has(trimmed.toLowerCase())) return trimmed;
  for (let i = 2; i < 100; i += 1) {
    const candidate = `${trimmed} (${i})`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${trimmed} (${Date.now()})`;
}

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

export async function POST(request: Request): Promise<Response> {
  const auth = await requireHumanJsonMutation(request, "integrations:connect", 30, 24 * 1024);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx, body } = auth.value;
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return noStoreJson(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const input = parsed.data;
    const siteUrl = getSiteUrl(new URL(request.url).origin);
    const state = await loadHubState(db, ctx.userId);
    const timestamp = nowIso();
    const id = newId();
    const provider: IntegrationProvider = input.provider;

    let connection: IntegrationConnection;
    const extra: Record<string, unknown> = {};

    if (provider === "telegram") {
      if (!input.bot_token) {
        return noStoreJson(
          { error: "Bot token is required. Create a bot with @BotFather and paste its token." },
          { status: 400 }
        );
      }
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
      const webhookSecret = generateOpaqueToken(24);
      const webhookUrl = `${siteUrl}/api/integrations/telegram/webhook/${id}`;
      let webhookRegistered = true;
      let warning: string | null = null;
      try {
        await setTelegramWebhook({
          botToken: input.bot_token,
          url: webhookUrl,
          secretToken: webhookSecret,
        });
      } catch (error) {
        webhookRegistered = false;
        warning =
          error instanceof Error
            ? `Bot verified, but webhook registration failed: ${error.message}. Re-register once this app is reachable on a public HTTPS URL.`
            : "Bot verified, but webhook registration failed.";
      }
      connection = {
        id,
        provider,
        name: uniqueName(
          state.connections,
          input.name || (botInfo.username ? `@${botInfo.username}` : botInfo.first_name)
        ),
        status: "pending_link",
        enabled: true,
        config: {
          bot_username: botInfo.username ?? "",
          bot_id: String(botInfo.id),
        },
        secrets_enc: encryptConnectionSecrets({
          bot_token: input.bot_token,
          webhook_secret: webhookSecret,
        }),
        external_id: null,
        external_label: null,
        link_code_hash: null,
        link_code_expires_at: null,
        linked_at: null,
        deliver_reminders: true,
        last_error: warning,
        last_event_at: null,
        created_at: timestamp,
        updated_at: timestamp,
      };
      extra.webhook_registered = webhookRegistered;
      extra.webhook_url = webhookUrl;
      if (warning) extra.warning = warning;
    } else if (provider === "whatsapp") {
      if (!input.phone_number_id || !input.access_token || !input.app_secret) {
        return noStoreJson(
          {
            error:
              "Phone number ID, access token and app secret are required for WhatsApp Cloud API.",
          },
          { status: 400 }
        );
      }
      let info: { display_phone_number: string | null; verified_name: string | null };
      try {
        info = await getWhatsAppPhoneInfo({
          phoneNumberId: input.phone_number_id,
          accessToken: input.access_token,
        });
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
      const verifyToken = generateOpaqueToken(18);
      connection = {
        id,
        provider,
        name: uniqueName(
          state.connections,
          input.name ||
            info.display_phone_number ||
            info.verified_name ||
            "WhatsApp"
        ),
        status: "pending_link",
        enabled: true,
        config: {
          phone_number_id: input.phone_number_id,
          verify_token: verifyToken,
          display_phone_number: info.display_phone_number ?? "",
          verified_name: info.verified_name ?? "",
        },
        secrets_enc: encryptConnectionSecrets({
          access_token: input.access_token,
          app_secret: input.app_secret,
        }),
        external_id: null,
        external_label: null,
        link_code_hash: null,
        link_code_expires_at: null,
        linked_at: null,
        deliver_reminders: true,
        last_error: null,
        last_event_at: null,
        created_at: timestamp,
        updated_at: timestamp,
      };
      extra.webhook_url = `${siteUrl}/api/integrations/whatsapp/webhook/${id}`;
      extra.verify_token = verifyToken;
    } else if (provider === "slack") {
      if (!input.webhook_url || !validateSlackUrl(input.webhook_url)) {
        return noStoreJson(
          { error: "Provide a valid Slack incoming webhook URL (https://hooks.slack.com/...)." },
          { status: 400 }
        );
      }
      connection = {
        id,
        provider,
        name: uniqueName(state.connections, input.name || "Slack"),
        status: "connected",
        enabled: true,
        config: {
          ...(input.description ? { description: input.description } : {}),
        },
        secrets_enc: encryptConnectionSecrets({
          webhook_url: input.webhook_url,
        }),
        external_id: "slack-webhook",
        external_label: input.description || "Slack incoming webhook",
        link_code_hash: null,
        link_code_expires_at: null,
        linked_at: timestamp,
        deliver_reminders: true,
        last_error: null,
        last_event_at: null,
        created_at: timestamp,
        updated_at: timestamp,
      };
    } else if (provider === "discord") {
      if (!input.webhook_url || !validateDiscordUrl(input.webhook_url)) {
        return noStoreJson(
          {
            error:
              "Provide a valid Discord webhook URL (https://discord.com/api/webhooks/...).",
          },
          { status: 400 }
        );
      }
      connection = {
        id,
        provider,
        name: uniqueName(state.connections, input.name || "Discord"),
        status: "connected",
        enabled: true,
        config: {
          ...(input.description ? { description: input.description } : {}),
        },
        secrets_enc: encryptConnectionSecrets({
          webhook_url: input.webhook_url,
        }),
        external_id: "discord-webhook",
        external_label: input.description || "Discord webhook",
        link_code_hash: null,
        link_code_expires_at: null,
        linked_at: timestamp,
        deliver_reminders: true,
        last_error: null,
        last_event_at: null,
        created_at: timestamp,
        updated_at: timestamp,
      };
    } else {
      if (!input.webhook_url || !isSafeWebhookUrl(input.webhook_url)) {
        return noStoreJson(
          {
            error:
              "Provide a public HTTPS webhook URL (localhost and private networks are blocked).",
          },
          { status: 400 }
        );
      }
      const signingSecret =
        input.signing_secret ?? `whsec_${generateOpaqueToken(24)}`;
      connection = {
        id,
        provider: "webhook",
        name: uniqueName(state.connections, input.name || "Custom Webhook"),
        status: "connected",
        enabled: true,
        config: {
          ...(input.description ? { description: input.description } : {}),
        },
        secrets_enc: encryptConnectionSecrets({
          url: input.webhook_url,
          secret: signingSecret,
        }),
        external_id: "custom-webhook",
        external_label: input.description || "Custom webhook",
        link_code_hash: null,
        link_code_expires_at: null,
        linked_at: timestamp,
        deliver_reminders: true,
        last_error: null,
        last_event_at: null,
        created_at: timestamp,
        updated_at: timestamp,
      };
      extra.signing_secret = signingSecret;
    }

    state.connections.push(connection);
    pushActivity(state, {
      type: "link",
      provider: connection.name,
      summary:
        provider === "telegram" || provider === "whatsapp"
          ? "Connection created — waiting for chat link"
          : "Connection created",
      status: "ok",
    });
    await saveHubState(db, ctx.userId, state);

    return noStoreJson(
      { connection: sanitizeConnection(connection), ...extra },
      { status: 201 }
    );
  } catch (err) {
    return handleOperationError(err, "Failed to create integration connection.");
  }
}

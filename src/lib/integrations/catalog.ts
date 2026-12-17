import type { IntegrationProvider, ProviderMeta } from "@/lib/integrations/types";

interface ProviderDefinition {
  id: IntegrationProvider;
  name: string;
  tagline: string;
  description: string;
  category: ProviderMeta["category"];
  capabilities: string[];
  setup: ProviderMeta["setup"];
}

const PROVIDERS: ProviderDefinition[] = [
  {
    id: "telegram",
    name: "Telegram",
    tagline: "Chat bot with reminders & commands",
    description:
      "Connect your own Telegram bot. Chat with it to add tasks, events and reminders, view today's agenda, and receive due reminders directly in Telegram.",
    category: "chat",
    capabilities: ["Two-way chat", "Reminder delivery", "Commands"],
    setup: "telegram_token",
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    tagline: "WhatsApp Cloud API assistant",
    description:
      "Connect a WhatsApp Business Cloud API number. Message it to create tasks, events and reminders, and get reminders delivered on WhatsApp.",
    category: "chat",
    capabilities: ["Two-way chat", "Reminder delivery", "Commands"],
    setup: "whatsapp_cloud",
  },
  {
    id: "gmail",
    name: "Gmail",
    tagline: "Send reminders & capture emails as tasks",
    description:
      "Connect Gmail with OAuth. Send reminder emails through your Gmail account and convert unread messages whose subject contains INNET into tasks.",
    category: "email",
    capabilities: ["Email delivery", "Inbox to tasks", "OAuth"],
    setup: "oauth",
  },
  {
    id: "outlook",
    name: "Outlook / Microsoft 365",
    tagline: "Send reminders & capture emails as tasks",
    description:
      "Connect Outlook with Microsoft OAuth. Send reminder emails from your Microsoft account and turn unread INNET-subject emails into tasks.",
    category: "email",
    capabilities: ["Email delivery", "Inbox to tasks", "OAuth"],
    setup: "oauth",
  },
  {
    id: "slack",
    name: "Slack",
    tagline: "Incoming webhook notifications",
    description:
      "Add a Slack incoming webhook so due reminders are posted to a channel or DM.",
    category: "notifications",
    capabilities: ["Reminder delivery", "Team channels"],
    setup: "webhook_url",
  },
  {
    id: "discord",
    name: "Discord",
    tagline: "Channel webhook notifications",
    description:
      "Add a Discord channel webhook to receive reminder notifications in your server or DM.",
    category: "notifications",
    capabilities: ["Reminder delivery", "Channels"],
    setup: "webhook_url",
  },
  {
    id: "webhook",
    name: "Custom Webhook / Automation",
    tagline: "Connect n8n, Home Assistant, Zapier & more",
    description:
      "Send reminder payloads to any HTTPS endpoint. Works with n8n, Make, Home Assistant, ntfy bridges and custom automations. Optional HMAC signing.",
    category: "automation",
    capabilities: ["Reminder delivery", "HMAC signing", "Any tool"],
    setup: "generic_webhook",
  },
];

function getSiteUrl(fallbackOrigin: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // fall through
    }
  }
  return fallbackOrigin;
}

export function getOAuthEnv(
  provider: "gmail" | "outlook",
  fallbackOrigin = "http://localhost:3000"
): {
  configured: boolean;
  missingEnv: string[];
  clientId: string;
  clientSecret: string;
  callbackUrl: string;
} {
  const siteUrl = getSiteUrl(fallbackOrigin);
  if (provider === "gmail") {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
    const missingEnv: string[] = [];
    if (!clientId) missingEnv.push("GOOGLE_CLIENT_ID");
    if (!clientSecret) missingEnv.push("GOOGLE_CLIENT_SECRET");
    return {
      configured: missingEnv.length === 0,
      missingEnv,
      clientId,
      clientSecret,
      callbackUrl: `${siteUrl}/api/integrations/oauth/gmail/callback`,
    };
  }

  const clientId = process.env.MICROSOFT_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET?.trim() ?? "";
  const missingEnv: string[] = [];
  if (!clientId) missingEnv.push("MICROSOFT_CLIENT_ID");
  if (!clientSecret) missingEnv.push("MICROSOFT_CLIENT_SECRET");
  return {
    configured: missingEnv.length === 0,
    missingEnv,
    clientId,
    clientSecret,
    callbackUrl: `${siteUrl}/api/integrations/oauth/outlook/callback`,
  };
}

export function getProviderCatalog(origin: string): ProviderMeta[] {
  return PROVIDERS.map((provider) => {
    if (provider.setup === "oauth") {
      const env = getOAuthEnv(provider.id as "gmail" | "outlook", origin);
      return {
        ...provider,
        configured: env.configured,
        missingEnv: env.missingEnv,
        callbackUrl: env.callbackUrl,
      };
    }
    return {
      ...provider,
      configured: true,
      missingEnv: [],
    };
  });
}

export function getProviderName(provider: string): string {
  return PROVIDERS.find((p) => p.id === provider)?.name ?? provider;
}

export { getSiteUrl };

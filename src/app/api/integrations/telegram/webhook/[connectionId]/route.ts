import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { safeEqual } from "@/lib/integrations/crypto";
import {
  decryptConnectionSecrets,
  findConnectionOwner,
} from "@/lib/integrations/store";
import { sendTelegramMessage } from "@/lib/integrations/telegram";
import { processInboundChat } from "@/lib/integrations/webhook-bot";
import { checkRateLimit } from "@/lib/security/distributed-rate-limit";
import {
  getClientIp,
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ connectionId: string }>;
}

interface TelegramUpdate {
  message?: {
    text?: string;
    caption?: string;
    chat?: { id?: number | string; type?: string };
    from?: { first_name?: string; last_name?: string; username?: string };
  };
}

export async function POST(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const ip = getClientIp(request);
  const rate = await checkRateLimit(`tg-webhook:${ip}`, 240, 60_000);
  if (!rate.allowed) {
    return new NextResponse("Too Many Requests", { status: 429 });
  }

  try {
    const { connectionId } = await context.params;
    if (!connectionId || connectionId.length > 64) {
      return NextResponse.json({ ok: true });
    }

    const bodyRes = await parseJsonBodyWithLimit(request, 128 * 1024);
    if (!bodyRes.ok) return bodyRes.response;

    const admin = createSupabaseAdminClient();
    const owner = await findConnectionOwner(admin, connectionId);
    if (!owner || owner.connection.provider !== "telegram") {
      // Return 200 so Telegram doesn't retry indefinitely for deleted bots.
      return NextResponse.json({ ok: true });
    }

    const secrets = decryptConnectionSecrets(owner.connection);
    const botToken =
      typeof secrets.bot_token === "string" ? secrets.bot_token : "";
    const webhookSecret =
      typeof secrets.webhook_secret === "string" ? secrets.webhook_secret : "";
    const providedSecret =
      request.headers.get("x-telegram-bot-api-secret-token") ?? "";

    if (!botToken || !webhookSecret || !safeEqual(webhookSecret, providedSecret)) {
      return noStoreJson({ error: "Invalid webhook secret" }, { status: 401 });
    }

    const update = bodyRes.data as TelegramUpdate;
    const message = update.message;
    const chatId = message?.chat?.id;
    const text = message?.text ?? message?.caption ?? "";
    if (chatId === undefined || chatId === null || !text) {
      return NextResponse.json({ ok: true });
    }

    const from = message?.from;
    const label =
      [from?.first_name, from?.last_name].filter(Boolean).join(" ").trim() ||
      (from?.username ? `@${from.username}` : null);

    const result = await processInboundChat({
      db: admin,
      userId: owner.userId,
      connectionId,
      provider: "telegram",
      text,
      externalId: String(chatId),
      externalLabel: label,
    });

    if (result?.reply) {
      try {
        await sendTelegramMessage(botToken, String(chatId), result.reply);
      } catch (sendError) {
        console.error("Telegram reply failed:", sendError);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Telegram webhook error:", error);
    // Always 200 so Telegram doesn't hammer retries; errors are logged.
    return NextResponse.json({ ok: true });
  }
}

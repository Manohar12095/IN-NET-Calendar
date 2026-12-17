const TELEGRAM_API = "https://api.telegram.org";

interface TelegramResponse<T> {
  ok: boolean;
  result?: T;
  description?: string;
}

async function telegramRequest<T>(
  botToken: string,
  method: string,
  payload?: Record<string, unknown>
): Promise<T> {
  const res = await fetch(`${TELEGRAM_API}/bot${botToken}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload ?? {}),
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.json().catch(() => null)) as TelegramResponse<T> | null;
  if (!res.ok || !data?.ok || data.result === undefined) {
    throw new Error(
      data?.description
        ? `Telegram ${method} failed: ${data.description}`
        : `Telegram ${method} failed with status ${res.status}`
    );
  }
  return data.result;
}

export async function getTelegramBotInfo(botToken: string): Promise<{
  id: number;
  username: string | null;
  first_name: string;
}> {
  return telegramRequest<{ id: number; username?: string; first_name: string }>(
    botToken,
    "getMe"
  ).then((r) => ({
    id: r.id,
    username: r.username ?? null,
    first_name: r.first_name,
  }));
}

export async function setTelegramWebhook(params: {
  botToken: string;
  url: string;
  secretToken: string;
}): Promise<void> {
  await telegramRequest(params.botToken, "setWebhook", {
    url: params.url,
    secret_token: params.secretToken,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  });
}

export async function deleteTelegramWebhook(botToken: string): Promise<void> {
  try {
    await telegramRequest(botToken, "deleteWebhook", {
      drop_pending_updates: false,
    });
  } catch {
    // Best-effort cleanup only.
  }
}

export async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string
): Promise<void> {
  const chunks = splitMessage(text, 3900);
  for (const chunk of chunks) {
    await telegramRequest(botToken, "sendMessage", {
      chat_id: chatId,
      text: chunk,
      disable_web_page_preview: true,
    });
  }
}

export function splitMessage(text: string, limit: number): string[] {
  if (text.length <= limit) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > limit) {
    let cut = remaining.lastIndexOf("\n", limit);
    if (cut < Math.floor(limit * 0.5)) cut = limit;
    chunks.push(remaining.slice(0, cut).trimEnd());
    remaining = remaining.slice(cut).trimStart();
  }
  if (remaining.length > 0) chunks.push(remaining);
  return chunks;
}

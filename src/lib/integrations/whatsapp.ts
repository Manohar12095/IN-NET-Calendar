import { splitMessage } from "@/lib/integrations/telegram";

export function getWhatsAppApiVersion(): string {
  return process.env.WHATSAPP_API_VERSION?.trim() || "v21.0";
}

interface GraphErrorBody {
  error?: { message?: string; code?: number };
}

async function parseGraphError(res: Response, fallback: string): Promise<Error> {
  const body = (await res.json().catch(() => null)) as GraphErrorBody | null;
  const message = body?.error?.message
    ? `${fallback}: ${body.error.message}`
    : `${fallback} (status ${res.status})`;
  return new Error(message);
}

export async function getWhatsAppPhoneInfo(params: {
  phoneNumberId: string;
  accessToken: string;
}): Promise<{ display_phone_number: string | null; verified_name: string | null }> {
  const version = getWhatsAppApiVersion();
  const url = new URL(
    `https://graph.facebook.com/${version}/${encodeURIComponent(params.phoneNumberId)}`
  );
  url.searchParams.set("fields", "display_phone_number,verified_name");
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${params.accessToken}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw await parseGraphError(res, "WhatsApp credentials check failed");
  }
  const data = (await res.json()) as {
    display_phone_number?: string;
    verified_name?: string;
  };
  return {
    display_phone_number: data.display_phone_number ?? null,
    verified_name: data.verified_name ?? null,
  };
}

export async function sendWhatsAppMessage(params: {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  text: string;
}): Promise<void> {
  const version = getWhatsAppApiVersion();
  const chunks = splitMessage(params.text, 3800);
  for (const chunk of chunks) {
    const res = await fetch(
      `https://graph.facebook.com/${version}/${encodeURIComponent(params.phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: params.to,
          type: "text",
          text: { preview_url: false, body: chunk },
        }),
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (!res.ok) {
      throw await parseGraphError(res, "WhatsApp message send failed");
    }
  }
}

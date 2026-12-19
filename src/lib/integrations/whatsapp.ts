import { splitMessage } from "@/lib/integrations/telegram";

export function getWhatsAppApiVersion(): string {
  return process.env.WHATSAPP_API_VERSION?.trim() || "v21.0";
}

interface GraphErrorBody {
  error?: { message?: string; code?: number };
}

export interface WhatsAppDeliveryStatus {
  id?: string;
  status?: string;
  timestamp?: string;
  recipient_id?: string;
  errors?: Array<{
    code?: number;
    title?: string;
    message?: string;
    error_data?: { details?: string };
  }>;
}

/**
 * Turn a failed WhatsApp Cloud API delivery status callback into a readable
 * message. Meta accepts outbound sends with HTTP 200 and reports asynchronous
 * failures (for example 131031 "Business Account locked") only via webhooks.
 */
export function describeWhatsAppFailure(
  status: WhatsAppDeliveryStatus
): string | null {
  if (status.status !== "failed") return null;
  const err = status.errors?.[0];
  const parts: string[] = [];
  if (typeof err?.code === "number") parts.push(`error ${err.code}`);
  const title = err?.title?.trim();
  if (title) parts.push(title);
  const detail = err?.message?.trim() || err?.error_data?.details?.trim();
  if (detail) parts.push(detail);
  const reason =
    parts.length > 0
      ? parts.join(" — ")
      : "Meta did not include an error reason";
  const recipient = status.recipient_id
    ? ` to +${status.recipient_id.replace(/^\+/, "")}`
    : "";
  const clipped = reason.length > 500 ? `${reason.slice(0, 497)}…` : reason;
  return `WhatsApp delivery failed${recipient}: ${clipped}`;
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

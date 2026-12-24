import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  hmacSha256Hex,
  safeEqual,
} from "@/lib/integrations/crypto";
import {
  decryptConnectionSecrets,
  findConnection,
  findConnectionOwner,
  loadHubState,
  nowIso,
  pushActivity,
  saveHubState,
} from "@/lib/integrations/store";
import {
  describeWhatsAppFailure,
  sendWhatsAppMessage,
  type WhatsAppDeliveryStatus,
} from "@/lib/integrations/whatsapp";
import { processInboundChat } from "@/lib/integrations/webhook-bot";
import { checkRateLimit } from "@/lib/security/distributed-rate-limit";
import { getClientIp, noStoreJson } from "@/lib/security/request-guard";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ connectionId: string }>;
}

interface WhatsAppMessage {
  id?: string;
  from?: string;
  type?: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: {
    button_reply?: { title?: string };
    list_reply?: { title?: string };
  };
}

interface WhatsAppPayload {
  entry?: Array<{
    changes?: Array<{
      value?: {
        contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
        messages?: WhatsAppMessage[];
        statuses?: WhatsAppDeliveryStatus[];
      };
    }>;
  }>;
}

function extractMessageText(message: WhatsAppMessage): string {
  return (
    message.text?.body ??
    message.button?.text ??
    message.interactive?.button_reply?.title ??
    message.interactive?.list_reply?.title ??
    ""
  );
}

/** Meta webhook verification handshake. */
export async function GET(
  request: Request,
  context: RouteContext
): Promise<Response> {
  try {
    const { connectionId } = await context.params;
    const url = new URL(request.url);
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token") ?? "";
    const challenge = url.searchParams.get("hub.challenge") ?? "";

    if (mode !== "subscribe" || !token) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const admin = createSupabaseAdminClient();
    const owner = await findConnectionOwner(admin, connectionId);
    if (!owner || owner.connection.provider !== "whatsapp") {
      return new NextResponse("Forbidden", { status: 403 });
    }
    const expected = owner.connection.config.verify_token ?? "";
    if (!expected || !safeEqual(expected, token)) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch {
    return new NextResponse("Forbidden", { status: 403 });
  }
}

/** Inbound WhatsApp Cloud API messages. */
export async function POST(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const ip = getClientIp(request);
  const rate = await checkRateLimit(`wa-webhook:${ip}`, 240, 60_000);
  if (!rate.allowed) {
    return new NextResponse("Too Many Requests", { status: 429 });
  }

  const ok = (): NextResponse =>
    new NextResponse("EVENT_RECEIVED", {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });

  try {
    const { connectionId } = await context.params;
    if (!connectionId || connectionId.length > 64) return ok();

    const declaredLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(declaredLength) && declaredLength > 512 * 1024) {
      return noStoreJson({ error: "Payload too large" }, { status: 413 });
    }
    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > 512 * 1024) {
      return noStoreJson({ error: "Payload too large" }, { status: 413 });
    }

    const admin = createSupabaseAdminClient();
    const owner = await findConnectionOwner(admin, connectionId);
    if (!owner || owner.connection.provider !== "whatsapp") return ok();

    const secrets = decryptConnectionSecrets(owner.connection);
    const appSecret =
      typeof secrets.app_secret === "string" ? secrets.app_secret : "";
    const providedSignature = request.headers.get("x-hub-signature-256") ?? "";
    if (!appSecret) {
      return noStoreJson(
        { error: "WhatsApp app secret not configured for this connection" },
        { status: 401 }
      );
    }
    const expectedSignature = `sha256=${hmacSha256Hex(appSecret, rawBody)}`;
    if (!safeEqual(expectedSignature, providedSignature.trim().toLowerCase())) {
      return noStoreJson({ error: "Invalid signature" }, { status: 401 });
    }

    let payload: WhatsAppPayload;
    try {
      payload = JSON.parse(rawBody) as WhatsAppPayload;
    } catch {
      return ok();
    }

    const messages: Array<{
      message: WhatsAppMessage;
      contactName: string | null;
    }> = [];
    const statuses: WhatsAppDeliveryStatus[] = [];
    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value;
        for (const message of value?.messages ?? []) {
          const contact = value?.contacts?.find(
            (c) => c.wa_id && c.wa_id === message.from
          );
          messages.push({
            message,
            contactName: contact?.profile?.name ?? null,
          });
        }
        statuses.push(...(value?.statuses ?? []));
      }
    }
    if (messages.length === 0 && statuses.length === 0) return ok();

    if (statuses.length > 0) {
      const recentStatusKeys = new Set(
        (owner.connection.config.recent_statuses ?? "")
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      );
      const newStatusKeys: string[] = [];
      const failures: string[] = [];
      let sawDelivered = false;

      for (const status of statuses) {
        const failure = describeWhatsAppFailure(status);
        if (failure) {
          const key = `${status.id ?? status.timestamp ?? "unknown"}:failed`;
          if (!recentStatusKeys.has(key)) {
            recentStatusKeys.add(key);
            newStatusKeys.push(key);
            failures.push(failure);
          }
        } else if (status.status === "delivered") {
          sawDelivered = true;
        }
      }

      if (failures.length > 0 || sawDelivered) {
        const latest = await loadHubState(admin, owner.userId);
        const latestConnection = findConnection(latest, connectionId);
        if (latestConnection) {
          const statusAt = nowIso();
          if (failures.length > 0) {
            latestConnection.last_error = failures[failures.length - 1]!;
            latestConnection.last_event_at = statusAt;
            pushActivity(
              latest,
              failures.map((detail) => ({
                type: "outbound" as const,
                provider: latestConnection.name,
                summary: "WhatsApp delivery failed",
                detail,
                status: "error" as const,
              }))
            );
          } else if (
            latestConnection.last_error?.startsWith("WhatsApp delivery failed")
          ) {
            latestConnection.last_error = null;
            latestConnection.last_event_at = statusAt;
          }
          if (newStatusKeys.length > 0) {
            const mergedStatuses = [
              ...newStatusKeys,
              ...(latestConnection.config.recent_statuses ?? "")
                .split(",")
                .map((v) => v.trim())
                .filter((v) => v && !newStatusKeys.includes(v)),
            ].slice(0, 25);
            latestConnection.config = {
              ...latestConnection.config,
              recent_statuses: mergedStatuses.join(","),
            };
          }
          latestConnection.updated_at = statusAt;
          await saveHubState(admin, owner.userId, latest);
        }
      }
    }

    if (messages.length === 0) return ok();

    const recentIds = new Set(
      (owner.connection.config.recent_messages ?? "")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean)
    );

    const phoneNumberId = owner.connection.config.phone_number_id ?? "";
    const accessToken =
      typeof secrets.access_token === "string" ? secrets.access_token : "";
    const processedIds: string[] = [];

    for (const { message, contactName } of messages) {
      if (message.id && recentIds.has(message.id)) continue;
      const from = message.from;
      const text = extractMessageText(message).trim();
      if (!from || !text) continue;

      try {
        const result = await processInboundChat({
          db: admin,
          userId: owner.userId,
          connectionId,
          provider: "whatsapp",
          text,
          externalId: from,
          externalLabel: contactName ?? `+${from}`,
        });
        if (result?.reply && phoneNumberId && accessToken) {
          await sendWhatsAppMessage({
            phoneNumberId,
            accessToken,
            to: from,
            text: result.reply,
          });
        }
      } catch (messageError) {
        console.error("WhatsApp message processing failed:", messageError);
      }
      if (message.id) processedIds.push(message.id);
    }

    if (processedIds.length > 0) {
      const latest = await loadHubState(admin, owner.userId);
      const latestConnection = findConnection(latest, connectionId);
      if (latestConnection) {
        const merged = [
          ...processedIds,
          ...(latestConnection.config.recent_messages ?? "")
            .split(",")
            .map((v) => v.trim())
            .filter((v) => v && !processedIds.includes(v)),
        ].slice(0, 25);
        latestConnection.config = {
          ...latestConnection.config,
          recent_messages: merged.join(","),
        };
        latestConnection.updated_at = nowIso();
        await saveHubState(admin, owner.userId, latest);
      }
    }

    return ok();
  } catch (error) {
    console.error("WhatsApp webhook error:", error);
    return ok();
  }
}

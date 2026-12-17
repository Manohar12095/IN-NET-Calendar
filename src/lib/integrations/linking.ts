import type { PlanningDb } from "@/lib/operations/audit";
import {
  generateLinkCode,
  normalizeLinkCode,
  safeEqual,
  sha256Hex,
} from "@/lib/integrations/crypto";
import {
  findConnection,
  loadHubState,
  nowIso,
  pushActivity,
  saveHubState,
} from "@/lib/integrations/store";
import type { IntegrationConnection } from "@/lib/integrations/types";

export type LinkAttemptResult =
  | { status: "linked" }
  | { status: "invalid" }
  | { status: "expired" }
  | { status: "not_a_code" };

const LINK_CODE_TTL_MS = 15 * 60_000;

/** Generate (and persist only the hash of) a one-time chat linking code. */
export async function generateLinkCodeForConnection(params: {
  db: PlanningDb;
  userId: string;
  connectionId: string;
}): Promise<{ code: string; expires_at: string }> {
  const state = await loadHubState(params.db, params.userId);
  const connection = findConnection(state, params.connectionId);
  if (!connection) throw new Error("Connection not found");
  if (connection.provider !== "telegram" && connection.provider !== "whatsapp") {
    throw new Error("Link codes are only available for chat providers");
  }

  const code = generateLinkCode(8);
  const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS).toISOString();
  connection.link_code_hash = sha256Hex(normalizeLinkCode(code));
  connection.link_code_expires_at = expiresAt;
  if (connection.status === "connected" && !connection.external_id) {
    connection.status = "pending_link";
  }
  connection.updated_at = nowIso();
  pushActivity(state, {
    type: "system",
    provider: connection.name,
    summary: "Link code generated",
    detail: "Valid for 15 minutes. Send it from the chat you want to connect.",
    status: "info",
  });
  await saveHubState(params.db, params.userId, state);
  return { code, expires_at: expiresAt };
}

function candidateTokens(text: string): string[] {
  const tokens = text
    .split(/\s+/)
    .map((t) => t.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, ""))
    .map((t) => normalizeLinkCode(t))
    .filter((t) => t.length >= 6 && t.length <= 16);
  return Array.from(new Set(tokens));
}

/**
 * Inspect an incoming chat message for a link code. When `manageState` is
 * true the caller (webhook handler) owns persistence; we mutate the passed
 * connection and return the result, and the caller calls `persistLinkedState`.
 */
export function checkLinkAttempt(
  connection: IntegrationConnection,
  text: string
): LinkAttemptResult {
  if (!connection.link_code_hash) return { status: "not_a_code" };

  const tokens = candidateTokens(text);
  for (const token of tokens) {
    const hash = sha256Hex(token);
    if (safeEqual(hash, connection.link_code_hash)) {
      const expiresMs = Date.parse(connection.link_code_expires_at ?? "");
      if (!Number.isFinite(expiresMs) || expiresMs < Date.now()) {
        return { status: "expired" };
      }
      return { status: "linked" };
    }
  }

  // Explicit link intent with a code that didn't match.
  if (/^\/?(?:start|link)\b/i.test(text.trim()) && tokens.length > 0) {
    const expiresMs = Date.parse(connection.link_code_expires_at ?? "");
    if (!Number.isFinite(expiresMs) || expiresMs < Date.now()) {
      return { status: "expired" };
    }
    return { status: "invalid" };
  }
  return { status: "not_a_code" };
}

/** Full link flow used by webhook handlers: load state, try link, save. */
export async function attemptLinkConnection(params: {
  db: PlanningDb;
  userId: string;
  connectionId: string;
  text: string;
  externalId: string;
  externalLabel: string | null;
}): Promise<LinkAttemptResult> {
  const state = await loadHubState(params.db, params.userId);
  const connection = findConnection(state, params.connectionId);
  if (!connection) return { status: "not_a_code" };

  const attempt = checkLinkAttempt(connection, params.text);
  if (attempt.status !== "linked") return attempt;

  connection.external_id = params.externalId;
  connection.external_label = params.externalLabel;
  connection.linked_at = nowIso();
  connection.status = "connected";
  connection.enabled = true;
  connection.link_code_hash = null;
  connection.link_code_expires_at = null;
  connection.last_error = null;
  connection.updated_at = nowIso();
  pushActivity(state, {
    type: "link",
    provider: connection.name,
    summary: `Chat linked${params.externalLabel ? ` (${params.externalLabel})` : ""}`,
    detail: "Reminders and chat commands are now active on this chat.",
    status: "ok",
  });
  await saveHubState(params.db, params.userId, state);
  return { status: "linked" };
}

/** Unlink a chat so a different chat/number can be linked with a new code. */
export async function unlinkConnection(params: {
  db: PlanningDb;
  userId: string;
  connectionId: string;
}): Promise<void> {
  const state = await loadHubState(params.db, params.userId);
  const connection = findConnection(state, params.connectionId);
  if (!connection) throw new Error("Connection not found");
  connection.external_id = null;
  connection.external_label = null;
  connection.linked_at = null;
  connection.link_code_hash = null;
  connection.link_code_expires_at = null;
  connection.status = "pending_link";
  connection.updated_at = nowIso();
  pushActivity(state, {
    type: "system",
    provider: connection.name,
    summary: "Chat unlinked",
    detail: "Generate a new link code to reconnect a chat.",
    status: "info",
  });
  await saveHubState(params.db, params.userId, state);
}

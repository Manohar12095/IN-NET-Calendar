import crypto from "node:crypto";
import type { PlanningDb } from "@/lib/operations/audit";
import type { Json } from "@/types/database";
import {
  decryptJson,
  encryptJson,
  sha256Hex,
} from "@/lib/integrations/crypto";
import type {
  ActivityType,
  IntegrationActivity,
  IntegrationConnection,
  IntegrationHubState,
  IntegrationProject,
  IntegrationProvider,
  SanitizedConnection,
  SanitizedProject,
} from "@/lib/integrations/types";

/**
 * The integration hub state is stored inside the existing
 * `settings.ai_auto_apply` JSONB document under a reserved namespaced key.
 * This keeps the feature fully functional without requiring a database
 * migration while preserving the user's AI auto-apply preferences.
 */
export const HUB_STATE_KEY = "__integrationHub";
const MAX_ACTIVITY = 80;

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function createEmptyHubState(): IntegrationHubState {
  return {
    version: 1,
    connections: [],
    projects: [],
    activity: [],
    updated_at: nowIso(),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseHubState(value: unknown): IntegrationHubState {
  if (!isRecord(value)) return createEmptyHubState();
  const rawHub = value[HUB_STATE_KEY];
  if (!isRecord(rawHub)) return createEmptyHubState();

  const connections = Array.isArray(rawHub.connections)
    ? (rawHub.connections.filter(isRecord) as unknown as IntegrationConnection[])
    : [];
  const projects = Array.isArray(rawHub.projects)
    ? (rawHub.projects.filter(isRecord) as unknown as IntegrationProject[])
    : [];
  const activity = Array.isArray(rawHub.activity)
    ? (rawHub.activity.filter(isRecord) as unknown as IntegrationActivity[])
    : [];

  return {
    version: 1,
    connections: connections.map((c) => ({
      ...c,
      config: isRecord(c.config) ? c.config : {},
      deliver_reminders:
        typeof c.deliver_reminders === "boolean" ? c.deliver_reminders : true,
    })),
    projects: projects.map((p) => ({
      ...p,
      webhooks: Array.isArray(p.webhooks) ? p.webhooks : [],
    })),
    activity: activity.slice(0, MAX_ACTIVITY),
    updated_at:
      typeof rawHub.updated_at === "string" ? rawHub.updated_at : nowIso(),
  };
}

export async function loadHubState(
  db: PlanningDb,
  userId: string
): Promise<IntegrationHubState> {
  const { data, error } = await db
    .from("settings")
    .select("ai_auto_apply")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load integration settings: ${error.message}`);
  }
  return parseHubState(data?.ai_auto_apply);
}

export async function saveHubState(
  db: PlanningDb,
  userId: string,
  state: IntegrationHubState
): Promise<void> {
  const nextState: IntegrationHubState = {
    ...state,
    version: 1,
    activity: state.activity.slice(0, MAX_ACTIVITY),
    updated_at: nowIso(),
  };

  const { data: existing, error: readError } = await db
    .from("settings")
    .select("ai_auto_apply")
    .eq("user_id", userId)
    .maybeSingle();

  if (readError) {
    throw new Error(`Failed to save integration settings: ${readError.message}`);
  }

  const base = isRecord(existing?.ai_auto_apply)
    ? (existing.ai_auto_apply as Record<string, Json>)
    : {};
  const nextAiAutoApply = {
    ...base,
    [HUB_STATE_KEY]: nextState as unknown as Json,
  };

  if (existing) {
    const { error } = await db
      .from("settings")
      .update({ ai_auto_apply: nextAiAutoApply })
      .eq("user_id", userId);
    if (error) {
      throw new Error(`Failed to save integration settings: ${error.message}`);
    }
  } else {
    const { error } = await db
      .from("settings")
      .insert({ user_id: userId, ai_auto_apply: nextAiAutoApply });
    if (error) {
      throw new Error(`Failed to save integration settings: ${error.message}`);
    }
  }
}

export interface ActivityInput {
  type: ActivityType;
  provider: string;
  summary: string;
  detail?: string | null;
  status?: "ok" | "error" | "info";
}

export function makeActivity(input: ActivityInput): IntegrationActivity {
  return {
    id: newId(),
    type: input.type,
    provider: input.provider,
    summary: input.summary.slice(0, 240),
    detail: input.detail ? input.detail.slice(0, 1000) : null,
    status: input.status ?? "ok",
    created_at: nowIso(),
  };
}

export function pushActivity(
  state: IntegrationHubState,
  input: ActivityInput | ActivityInput[]
): void {
  const items = Array.isArray(input) ? input : [input];
  const entries = items.map(makeActivity);
  state.activity = [...entries.reverse(), ...state.activity].slice(
    0,
    MAX_ACTIVITY
  );
}

/**
 * Re-load state, append activity entry/entries, save. Safe to call after
 * nested operations that may have modified the hub state themselves.
 */
export async function appendActivity(
  db: PlanningDb,
  userId: string,
  input: ActivityInput | ActivityInput[]
): Promise<void> {
  try {
    const state = await loadHubState(db, userId);
    pushActivity(state, input);
    await saveHubState(db, userId, state);
  } catch (error) {
    console.error("Failed to append integration activity:", error);
  }
}

export async function scanHubStates(
  db: PlanningDb
): Promise<Array<{ userId: string; state: IntegrationHubState }>> {
  const { data, error } = await db
    .from("settings")
    .select("user_id, ai_auto_apply")
    .limit(1000);
  if (error || !data) return [];
  return data
    .map((row) => ({
      userId: row.user_id,
      state: parseHubState(row.ai_auto_apply),
    }))
    .filter((entry) => entry.state.connections.length > 0);
}

export function sanitizeConnection(
  connection: IntegrationConnection
): SanitizedConnection {
  const { secrets_enc, ...rest } = connection;
  return {
    ...rest,
    has_secrets: Boolean(secrets_enc),
  };
}

export function sanitizeConnectionForProvider(
  connection: IntegrationConnection
): SanitizedConnection {
  return sanitizeConnection(connection);
}

export function sanitizeProject(
  project: IntegrationProject,
  userId: string,
  siteUrl: string,
  rawInboundToken: string | null
): SanitizedProject {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    api_key_id: project.api_key_id,
    api_key_prefix: project.api_key_prefix,
    enabled: project.enabled,
    inbound_url: rawInboundToken
      ? `${siteUrl}/api/inbound/${userId}/${rawInboundToken}`
      : "",
    webhooks: project.webhooks.map((w) => ({
      id: w.id,
      url: w.url,
      events: w.events,
      enabled: w.enabled,
      description: w.description,
      created_at: w.created_at,
      last_status: w.last_status,
      last_delivered_at: w.last_delivered_at,
    })),
    created_at: project.created_at,
    updated_at: project.updated_at,
  };
}

export function decryptConnectionSecrets(
  connection: IntegrationConnection
): Record<string, unknown> {
  return (
    decryptJson<Record<string, unknown>>(connection.secrets_enc) ?? {}
  );
}

export function encryptConnectionSecrets(
  secrets: Record<string, unknown>
): string {
  return encryptJson(secrets);
}

export function findConnection(
  state: IntegrationHubState,
  connectionId: string
): IntegrationConnection | undefined {
  return state.connections.find((c) => c.id === connectionId);
}

export function isConnectionProvider(
  value: string
): value is IntegrationProvider {
  return [
    "telegram",
    "whatsapp",
    "gmail",
    "outlook",
    "slack",
    "discord",
    "webhook",
  ].includes(value);
}

/** Locate the owning user for a connection id across all stored hub states. */
export async function findConnectionOwner(
  db: PlanningDb,
  connectionId: string
): Promise<{ userId: string; connection: IntegrationConnection } | null> {
  const { data, error } = await db
    .from("settings")
    .select("user_id, ai_auto_apply")
    .limit(2000);
  if (error || !data) return null;
  for (const row of data) {
    const state = parseHubState(row.ai_auto_apply);
    const connection = state.connections.find((c) => c.id === connectionId);
    if (connection) return { userId: row.user_id, connection };
  }
  return null;
}

export function getProjectInboundToken(
  project: IntegrationProject
): string | null {
  const decrypted = decryptJson<{ token?: string }>(project.inbound_token_enc);
  return decrypted?.token ?? null;
}

/** Find an enabled project matching an inbound token hash. */
export function findProjectByInboundToken(params: {
  state: IntegrationHubState;
  rawToken: string;
}): IntegrationProject | null {
  const hash = sha256Hex(params.rawToken);
  for (const project of params.state.projects) {
    if (!project.enabled) continue;
    if (project.inbound_token_hash && safeEqualHash(hash, project.inbound_token_hash)) {
      return project;
    }
  }
  return null;
}

function safeEqualHash(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  try {
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

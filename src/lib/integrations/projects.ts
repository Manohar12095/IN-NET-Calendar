import type { PlanningDb } from "@/lib/operations/audit";
import { mintApiKeyMaterial } from "@/lib/api-auth";
import {
  decryptJson,
  encryptJson,
  generateOpaqueToken,
  isSafeWebhookUrl,
  sha256Hex,
} from "@/lib/integrations/crypto";
import {
  loadHubState,
  newId,
  nowIso,
  pushActivity,
  sanitizeProject,
  saveHubState,
} from "@/lib/integrations/store";
import {
  PROJECT_EVENT_TYPES,
  type IntegrationHubState,
  type IntegrationProject,
  type OutboundWebhook,
  type ProjectEventType,
  type SanitizedProject,
} from "@/lib/integrations/types";
import type { Json } from "@/types/database";

export interface ProjectWebhookInput {
  url: string;
  events?: string[];
  description?: string | null;
  secret?: string;
}

export interface SanitizedWebhookWithSecret {
  id: string;
  url: string;
  events: string[];
  enabled: boolean;
  description: string | null;
  created_at: string;
  last_status: number | null;
  last_delivered_at: string | null;
  signing_secret?: string;
}

export function normalizeWebhookEvents(events: string[] | undefined): string[] {
  const cleaned = (events ?? [])
    .map((e) => e.trim())
    .filter((e) => e === "*" || PROJECT_EVENT_TYPES.includes(e as ProjectEventType));
  const unique = Array.from(new Set(cleaned));
  return unique.length > 0 ? unique : ["*"];
}

export function buildOutboundWebhook(
  input: ProjectWebhookInput
): { webhook: OutboundWebhook; signingSecret: string } {
  const url = input.url.trim();
  if (!isSafeWebhookUrl(url)) {
    throw new Error("Invalid webhook URL: must be a public HTTPS endpoint");
  }
  const providedSecret = input.secret?.trim();
  if (providedSecret && providedSecret.length < 16) {
    throw new Error("Webhook signing secret must be at least 16 characters");
  }
  const signingSecret =
    providedSecret && providedSecret.length >= 16
      ? providedSecret
      : `whsec_${generateOpaqueToken(24)}`;

  const webhook: OutboundWebhook = {
    id: newId(),
    url,
    events: normalizeWebhookEvents(input.events),
    enabled: true,
    description: input.description?.trim().slice(0, 200) || null,
    secret_enc: encryptJson({ secret: signingSecret }),
    created_at: nowIso(),
    last_status: null,
    last_delivered_at: null,
  };
  return { webhook, signingSecret };
}

function projectInboundToken(project: IntegrationProject): string {
  return (
    decryptJson<{ token?: string }>(project.inbound_token_enc)?.token ?? ""
  );
}

export function toSanitizedProject(
  project: IntegrationProject,
  userId: string,
  siteUrl: string
): SanitizedProject {
  return sanitizeProject(
    project,
    userId,
    siteUrl.replace(/\/$/, ""),
    projectInboundToken(project) || null
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "webhook";
  }
}

async function revokeApiKey(
  db: PlanningDb,
  userId: string,
  apiKeyId: string | null
): Promise<void> {
  if (!apiKeyId) return;
  await db
    .from("api_keys")
    .update({ revoked_at: nowIso() })
    .eq("id", apiKeyId)
    .eq("user_id", userId);
}

async function insertProjectApiKey(
  db: PlanningDb,
  userId: string,
  projectName: string
): Promise<{ id: string; prefix: string; rawKey: string }> {
  const { rawKey, keyPrefix, keyHash } = await mintApiKeyMaterial();
  const { data, error } = await db
    .from("api_keys")
    .insert({
      user_id: userId,
      name: `Project: ${projectName}`.slice(0, 80),
      key_prefix: keyPrefix,
      key_hash: keyHash,
      created_via: "manual",
      permissions: {
        read: true,
        create: true,
        update: true,
        complete: true,
        delete: true,
      } as unknown as Json,
      expires_at: null,
    })
    .select("id")
    .single();
  if (error || !data) {
    throw new Error(`Failed to create project API key: ${error?.message ?? "unknown"}`);
  }
  return { id: data.id, prefix: keyPrefix, rawKey };
}

export interface CreateProjectResult {
  project: SanitizedProject;
  api_key: string;
  webhooks: SanitizedWebhookWithSecret[];
}

export async function createProject(params: {
  db: PlanningDb;
  userId: string;
  name: string;
  description?: string | null;
  webhooks?: ProjectWebhookInput[];
  siteUrl: string;
}): Promise<CreateProjectResult> {
  const name = params.name.trim();
  if (!name || name.length > 80) {
    throw new Error("Project name must be 1-80 characters");
  }

  const state = await loadHubState(params.db, params.userId);
  if (state.projects.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    throw new Error("A project with this name already exists");
  }

  const built = (params.webhooks ?? []).map(buildOutboundWebhook);
  const apiKey = await insertProjectApiKey(params.db, params.userId, name);
  const inboundToken = generateOpaqueToken(24, "innet_in_");
  const timestamp = nowIso();

  const project: IntegrationProject = {
    id: newId(),
    name,
    description: params.description?.trim().slice(0, 500) || null,
    api_key_id: apiKey.id,
    api_key_prefix: apiKey.prefix,
    inbound_token_hash: sha256Hex(inboundToken),
    inbound_token_enc: encryptJson({ token: inboundToken }),
    enabled: true,
    webhooks: built.map((b) => b.webhook),
    created_at: timestamp,
    updated_at: timestamp,
  };

  state.projects.push(project);
  pushActivity(state, {
    type: "system",
    provider: name,
    summary: `Project connected (${built.length} outbound webhook${built.length === 1 ? "" : "s"})`,
    detail: "Inbound URL and API key generated.",
    status: "ok",
  });
  await saveHubState(params.db, params.userId, state);

  const secretById = new Map(
    built.map((b) => [b.webhook.id, b.signingSecret] as const)
  );
  const sanitized = toSanitizedProject(project, params.userId, params.siteUrl);
  return {
    project: {
      ...sanitized,
      webhooks: sanitized.webhooks.map((w) => ({
        ...w,
        signing_secret: secretById.get(w.id),
      })),
    },
    api_key: apiKey.rawKey,
    webhooks: sanitized.webhooks.map((w) => ({
      ...w,
      signing_secret: secretById.get(w.id),
    })),
  };
}

export async function getProjectOrThrow(
  state: IntegrationHubState,
  projectId: string
): Promise<IntegrationProject> {
  const project = state.projects.find((p) => p.id === projectId);
  if (!project) throw new Error("Project not found");
  return project;
}

export async function updateProject(params: {
  db: PlanningDb;
  userId: string;
  projectId: string;
  siteUrl: string;
  patch: {
    name?: string;
    description?: string | null;
    enabled?: boolean;
  };
}): Promise<SanitizedProject> {
  const state = await loadHubState(params.db, params.userId);
  const project = await getProjectOrThrow(state, params.projectId);

  if (params.patch.name !== undefined) {
    const name = params.patch.name.trim();
    if (!name || name.length > 80) {
      throw new Error("Project name must be 1-80 characters");
    }
    if (
      state.projects.some(
        (p) =>
          p.id !== project.id && p.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      throw new Error("A project with this name already exists");
    }
    project.name = name;
  }
  if (params.patch.description !== undefined) {
    project.description = params.patch.description?.trim().slice(0, 500) || null;
  }
  if (params.patch.enabled !== undefined) {
    project.enabled = params.patch.enabled;
  }
  project.updated_at = nowIso();
  await saveHubState(params.db, params.userId, state);
  return toSanitizedProject(project, params.userId, params.siteUrl);
}

export async function deleteProject(params: {
  db: PlanningDb;
  userId: string;
  projectId: string;
}): Promise<void> {
  const state = await loadHubState(params.db, params.userId);
  const project = await getProjectOrThrow(state, params.projectId);
  await revokeApiKey(params.db, params.userId, project.api_key_id);
  state.projects = state.projects.filter((p) => p.id !== project.id);
  pushActivity(state, {
    type: "system",
    provider: project.name,
    summary: "Project disconnected",
    detail: "API key revoked; inbound URL and outbound webhooks removed.",
    status: "info",
  });
  await saveHubState(params.db, params.userId, state);
}

export async function rotateProjectInboundToken(params: {
  db: PlanningDb;
  userId: string;
  projectId: string;
  siteUrl: string;
}): Promise<SanitizedProject> {
  const state = await loadHubState(params.db, params.userId);
  const project = await getProjectOrThrow(state, params.projectId);
  const inboundToken = generateOpaqueToken(24, "innet_in_");
  project.inbound_token_hash = sha256Hex(inboundToken);
  project.inbound_token_enc = encryptJson({ token: inboundToken });
  project.updated_at = nowIso();
  pushActivity(state, {
    type: "system",
    provider: project.name,
    summary: "Inbound webhook URL rotated",
    detail: "Previous inbound URL is no longer accepted.",
    status: "info",
  });
  await saveHubState(params.db, params.userId, state);
  return toSanitizedProject(project, params.userId, params.siteUrl);
}

export async function rotateProjectApiKey(params: {
  db: PlanningDb;
  userId: string;
  projectId: string;
}): Promise<{ api_key: string; project: IntegrationProject }> {
  const state = await loadHubState(params.db, params.userId);
  const project = await getProjectOrThrow(state, params.projectId);
  const oldKeyId = project.api_key_id;
  const created = await insertProjectApiKey(params.db, params.userId, project.name);
  project.api_key_id = created.id;
  project.api_key_prefix = created.prefix;
  project.updated_at = nowIso();
  await revokeApiKey(params.db, params.userId, oldKeyId);
  pushActivity(state, {
    type: "system",
    provider: project.name,
    summary: "Project API key rotated",
    detail: "Previous API key has been revoked.",
    status: "info",
  });
  await saveHubState(params.db, params.userId, state);
  return { api_key: created.rawKey, project };
}

export async function addProjectWebhook(params: {
  db: PlanningDb;
  userId: string;
  projectId: string;
  input: ProjectWebhookInput;
  siteUrl: string;
}): Promise<{ project: SanitizedProject; signing_secret: string }> {
  const state = await loadHubState(params.db, params.userId);
  const project = await getProjectOrThrow(state, params.projectId);
  if (project.webhooks.length >= 10) {
    throw new Error("A project can have at most 10 outbound webhooks");
  }
  const built = buildOutboundWebhook(params.input);
  project.webhooks.push(built.webhook);
  project.updated_at = nowIso();
  pushActivity(state, {
    type: "system",
    provider: project.name,
    summary: `Outbound webhook added → ${hostOf(built.webhook.url)}`,
    detail: `Events: ${built.webhook.events.join(", ")}`,
    status: "ok",
  });
  await saveHubState(params.db, params.userId, state);
  return {
    project: toSanitizedProject(project, params.userId, params.siteUrl),
    signing_secret: built.signingSecret,
  };
}

export async function updateProjectWebhook(params: {
  db: PlanningDb;
  userId: string;
  projectId: string;
  webhookId: string;
  siteUrl: string;
  patch: {
    url?: string;
    events?: string[];
    enabled?: boolean;
    description?: string | null;
  };
}): Promise<SanitizedProject> {
  const state = await loadHubState(params.db, params.userId);
  const project = await getProjectOrThrow(state, params.projectId);
  const webhook = project.webhooks.find((w) => w.id === params.webhookId);
  if (!webhook) throw new Error("Webhook not found");
  if (params.patch.url !== undefined) {
    const url = params.patch.url.trim();
    if (!isSafeWebhookUrl(url)) {
      throw new Error("Invalid webhook URL: must be a public HTTPS endpoint");
    }
    webhook.url = url;
  }
  if (params.patch.events !== undefined) {
    webhook.events = normalizeWebhookEvents(params.patch.events);
  }
  if (params.patch.enabled !== undefined) {
    webhook.enabled = params.patch.enabled;
  }
  if (params.patch.description !== undefined) {
    webhook.description = params.patch.description?.trim().slice(0, 200) || null;
  }
  project.updated_at = nowIso();
  await saveHubState(params.db, params.userId, state);
  return toSanitizedProject(project, params.userId, params.siteUrl);
}

export async function deleteProjectWebhook(params: {
  db: PlanningDb;
  userId: string;
  projectId: string;
  webhookId: string;
  siteUrl: string;
}): Promise<SanitizedProject> {
  const state = await loadHubState(params.db, params.userId);
  const project = await getProjectOrThrow(state, params.projectId);
  const before = project.webhooks.length;
  project.webhooks = project.webhooks.filter((w) => w.id !== params.webhookId);
  if (project.webhooks.length === before) {
    throw new Error("Webhook not found");
  }
  project.updated_at = nowIso();
  await saveHubState(params.db, params.userId, state);
  return toSanitizedProject(project, params.userId, params.siteUrl);
}

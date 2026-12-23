import { createTask } from "@/lib/operations/tasks";
import type { ActorContext, PlanningDb } from "@/lib/operations/audit";
import { getOAuthEnv } from "@/lib/integrations/catalog";
import {
  decryptConnectionSecrets,
  encryptConnectionSecrets,
  findConnection,
  loadHubState,
  nowIso,
  saveHubState,
} from "@/lib/integrations/store";
import type { IntegrationConnection } from "@/lib/integrations/types";

const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.modify",
].join(" ");

const MICROSOFT_SCOPES = [
  "offline_access",
  "User.Read",
  "Mail.Send",
  "Mail.ReadWrite",
].join(" ");

const REQUIRED_GOOGLE_SCOPE_SUFFIXES = [
  "auth/gmail.send",
  "auth/gmail.modify",
];

const REQUIRED_MICROSOFT_SCOPES = [
  "user.read",
  "mail.send",
  "mail.readwrite",
];

/**
 * Verify the token response actually granted the scopes needed for
 * reminder delivery and inbox-to-task sync. Providers may return a reduced
 * scope set when the user unchecks permissions on the consent screen.
 */
export function hasRequiredOAuthScopes(
  provider: "gmail" | "outlook",
  grantedScope: string | null | undefined
): boolean {
  if (!grantedScope) return false;
  const granted = grantedScope
    .split(/\s+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (granted.length === 0) return false;
  if (provider === "gmail") {
    return REQUIRED_GOOGLE_SCOPE_SUFFIXES.every((suffix) =>
      granted.some((scope) => scope.endsWith(suffix))
    );
  }
  return REQUIRED_MICROSOFT_SCOPES.every((required) =>
    granted.some(
      (scope) => scope === required || scope.endsWith(`/${required}`)
    )
  );
}

interface OAuthTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
}

export interface OAuthExchangeResult {
  email: string;
  name: string | null;
  accessToken: string;
  refreshToken: string | null;
  expiresAt: string;
  scope: string | null;
}

export function buildOAuthAuthorizeUrl(params: {
  provider: "gmail" | "outlook";
  state: string;
  origin: string;
}): { url: string; callbackUrl: string } {
  const env = getOAuthEnv(params.provider, params.origin);
  if (!env.configured) {
    throw new Error(
      `Missing OAuth configuration: ${env.missingEnv.join(", ")}`
    );
  }

  if (params.provider === "gmail") {
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", env.clientId);
    url.searchParams.set("redirect_uri", env.callbackUrl);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", GOOGLE_SCOPES);
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "consent");
    url.searchParams.set("include_granted_scopes", "true");
    url.searchParams.set("state", params.state);
    return { url: url.toString(), callbackUrl: env.callbackUrl };
  }

  const url = new URL(
    "https://login.microsoftonline.com/common/oauth2/v2.0/authorize"
  );
  url.searchParams.set("client_id", env.clientId);
  url.searchParams.set("redirect_uri", env.callbackUrl);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("response_mode", "query");
  url.searchParams.set("scope", MICROSOFT_SCOPES);
  url.searchParams.set("state", params.state);
  return { url: url.toString(), callbackUrl: env.callbackUrl };
}

export async function exchangeOAuthCode(params: {
  provider: "gmail" | "outlook";
  code: string;
  origin: string;
}): Promise<OAuthExchangeResult> {
  const env = getOAuthEnv(params.provider, params.origin);
  if (!env.configured) {
    throw new Error(
      `Missing OAuth configuration: ${env.missingEnv.join(", ")}`
    );
  }

  const tokenUrl =
    params.provider === "gmail"
      ? "https://oauth2.googleapis.com/token"
      : "https://login.microsoftonline.com/common/oauth2/v2.0/token";

  const body = new URLSearchParams({
    code: params.code,
    client_id: env.clientId,
    client_secret: env.clientSecret,
    redirect_uri: env.callbackUrl,
    grant_type: "authorization_code",
  });
  if (params.provider === "outlook") {
    body.set("scope", MICROSOFT_SCOPES);
  }

  const tokenRes = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(15_000),
  });
  const tokenData = (await tokenRes.json().catch(() => null)) as
    | OAuthTokenResponse
    | null;
  if (!tokenRes.ok || !tokenData?.access_token) {
    throw new Error(
      tokenData?.error_description ||
        tokenData?.error ||
        `OAuth token exchange failed (${tokenRes.status})`
    );
  }

  const expiresAt = new Date(
    Date.now() + (tokenData.expires_in ?? 3600) * 1000
  ).toISOString();

  if (params.provider === "gmail") {
    const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(10_000),
    });
    const user = (await userRes.json().catch(() => null)) as
      | { email?: string; name?: string }
      | null;
    if (!userRes.ok || !user?.email) {
      throw new Error("Could not read Gmail profile after OAuth exchange");
    }
    return {
      email: user.email,
      name: user.name ?? null,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token ?? null,
      expiresAt,
      scope: tokenData.scope ?? null,
    };
  }

  const meRes = await fetch(
    "https://graph.microsoft.com/v1.0/me?$select=displayName,mail,userPrincipalName",
    {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(10_000),
    }
  );
  const me = (await meRes.json().catch(() => null)) as
    | { displayName?: string; mail?: string; userPrincipalName?: string }
    | null;
  const email = me?.mail || me?.userPrincipalName;
  if (!meRes.ok || !email) {
    throw new Error("Could not read Microsoft profile after OAuth exchange");
  }
  return {
    email,
    name: me?.displayName ?? null,
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token ?? null,
    expiresAt,
    scope: tokenData.scope ?? null,
  };
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function encodeMimeSubject(subject: string): string {
  const clean = sanitizeHeaderValue(subject);
  if (/^[\x20-\x7e]*$/.test(clean)) return clean;
  return `=?UTF-8?B?${Buffer.from(clean, "utf8").toString("base64")}?=`;
}

function buildMimeMessage(params: {
  from: string;
  to: string;
  subject: string;
  html: string;
  text?: string;
}): string {
  const to = sanitizeHeaderValue(params.to);
  const from = sanitizeHeaderValue(params.from);
  const subject = encodeMimeSubject(params.subject);
  const htmlBase64 = Buffer.from(params.html, "utf8").toString("base64");
  return [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    htmlBase64,
  ].join("\r\n");
}

interface EmailSecrets {
  access_token?: string;
  refresh_token?: string;
  scope?: string | null;
  [key: string]: unknown;
}

function decryptEmailSecrets(connection: IntegrationConnection): EmailSecrets {
  return decryptConnectionSecrets(connection) as EmailSecrets;
}

async function persistRefreshedAccessToken(params: {
  db: PlanningDb;
  userId: string;
  connectionId: string;
  secrets: EmailSecrets;
  expiresAt: string;
}): Promise<void> {
  const state = await loadHubState(params.db, params.userId);
  const connection = findConnection(state, params.connectionId);
  if (!connection) return;
  connection.secrets_enc = encryptConnectionSecrets(params.secrets);
  connection.config = {
    ...connection.config,
    token_expires_at: params.expiresAt,
  };
  connection.updated_at = nowIso();
  await saveHubState(params.db, params.userId, state);
}

async function refreshAccessToken(params: {
  db: PlanningDb;
  userId: string;
  connection: IntegrationConnection;
  secrets: EmailSecrets;
}): Promise<string> {
  const { connection, secrets } = params;
  const provider = connection.provider as "gmail" | "outlook";
  if (!secrets.refresh_token) {
    throw new Error(
      `${provider === "gmail" ? "Gmail" : "Outlook"} login expired. Reconnect the account in Integrations.`
    );
  }
  const env = getOAuthEnv(provider);
  if (!env.configured) {
    throw new Error("OAuth client credentials are not configured on the server.");
  }

  const tokenUrl =
    provider === "gmail"
      ? "https://oauth2.googleapis.com/token"
      : "https://login.microsoftonline.com/common/oauth2/v2.0/token";
  const body = new URLSearchParams({
    client_id: env.clientId,
    client_secret: env.clientSecret,
    refresh_token: secrets.refresh_token,
    grant_type: "refresh_token",
  });
  if (provider === "outlook") {
    body.set("scope", MICROSOFT_SCOPES);
  }

  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => null)) as
    | OAuthTokenResponse
    | null;
  if (!res.ok || !data?.access_token) {
    throw new Error(
      data?.error_description ||
        data?.error ||
        `Failed to refresh ${provider} access token`
    );
  }

  const expiresAt = new Date(
    Date.now() + (data.expires_in ?? 3600) * 1000
  ).toISOString();
  const nextSecrets: EmailSecrets = {
    ...secrets,
    access_token: data.access_token,
    // Google may rotate refresh tokens; keep the existing one otherwise.
    refresh_token: data.refresh_token ?? secrets.refresh_token,
    scope: data.scope ?? secrets.scope ?? null,
  };

  await persistRefreshedAccessToken({
    db: params.db,
    userId: params.userId,
    connectionId: connection.id,
    secrets: nextSecrets,
    expiresAt,
  });

  return data.access_token;
}

async function getAccessToken(params: {
  db: PlanningDb;
  userId: string;
  connection: IntegrationConnection;
}): Promise<string> {
  const secrets = decryptEmailSecrets(params.connection);
  const expiresMs = Date.parse(params.connection.config.token_expires_at ?? "");
  if (
    secrets.access_token &&
    Number.isFinite(expiresMs) &&
    expiresMs > Date.now() + 60_000
  ) {
    return secrets.access_token;
  }
  return refreshAccessToken({
    db: params.db,
    userId: params.userId,
    connection: params.connection,
    secrets,
  });
}

export async function sendGmailEmail(params: {
  db: PlanningDb;
  userId: string;
  connection: IntegrationConnection;
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  const accessToken = await getAccessToken(params);
  const raw = Buffer.from(
    buildMimeMessage({
      from: params.connection.config.email || "me",
      to: params.to,
      subject: params.subject,
      html: params.html,
    }),
    "utf8"
  ).toString("base64url");

  const res = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw }),
      signal: AbortSignal.timeout(15_000),
    }
  );
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    throw new Error(
      `Gmail send failed: ${err?.error?.message ?? `status ${res.status}`}`
    );
  }
}

export async function sendOutlookEmail(params: {
  db: PlanningDb;
  userId: string;
  connection: IntegrationConnection;
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  const accessToken = await getAccessToken(params);
  const res = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: {
        subject: params.subject,
        body: { contentType: "HTML", content: params.html },
        toRecipients: [{ emailAddress: { address: params.to } }],
      },
      saveToSentItems: true,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    throw new Error(
      `Outlook send failed: ${err?.error?.message ?? `status ${res.status}`}`
    );
  }
}

function cleanEmailTaskTitle(subject: string): string {
  const stripped = subject
    .replace(/^\s*\[?\s*innet\s*\]?\s*[-:–]?\s*/i, "")
    .trim();
  const title = (stripped || subject || "Email task").slice(0, 200);
  return title || "Email task";
}

function buildEmailTaskDescription(params: {
  from: string;
  date: string | null;
  body: string;
}): string {
  const lines: string[] = [];
  if (params.from) lines.push(`From: ${params.from}`);
  if (params.date) lines.push(`Date: ${params.date}`);
  const body = params.body.replace(/\s+/g, " ").trim();
  if (body) lines.push("", body);
  return lines.join("\n").slice(0, 5000);
}

interface GmailHeader {
  name?: string;
  value?: string;
}

interface GmailPayloadPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPayloadPart[];
}

function extractGmailText(payload: GmailPayloadPart | undefined): string {
  if (!payload) return "";
  if (payload.mimeType === "text/plain" && payload.body?.data) {
    return Buffer.from(payload.body.data, "base64url").toString("utf8");
  }
  for (const part of payload.parts ?? []) {
    const found = extractGmailText(part);
    if (found) return found;
  }
  return "";
}

export interface MailSyncResult {
  created: number;
  titles: string[];
  errors: string[];
}

export async function syncGmailToTasks(params: {
  db: PlanningDb;
  userId: string;
  connection: IntegrationConnection;
  timezone: string;
}): Promise<MailSyncResult> {
  const accessToken = await getAccessToken(params);
  const listUrl = new URL(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages"
  );
  listUrl.searchParams.set(
    "q",
    'is:unread subject:INNET newer_than:7d -in:spam -in:trash'
  );
  listUrl.searchParams.set("maxResults", "10");

  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!listRes.ok) {
    const err = (await listRes.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    throw new Error(
      `Gmail sync failed: ${err?.error?.message ?? `status ${listRes.status}`}`
    );
  }
  const list = (await listRes.json()) as {
    messages?: Array<{ id: string }>;
  };
  const messages = list.messages ?? [];
  const result: MailSyncResult = { created: 0, titles: [], errors: [] };
  const ctx: ActorContext = {
    userId: params.userId,
    actor: "integration",
    timezone: params.timezone,
  };

  for (const msg of messages) {
    try {
      const detailRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(msg.id)}?format=full`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(15_000),
        }
      );
      if (!detailRes.ok) continue;
      const detail = (await detailRes.json()) as {
        snippet?: string;
        payload?: GmailPayloadPart & { headers?: GmailHeader[] };
      };
      const headers = detail.payload?.headers ?? [];
      const subject =
        headers.find((h) => h.name?.toLowerCase() === "subject")?.value ?? "";
      const from =
        headers.find((h) => h.name?.toLowerCase() === "from")?.value ?? "";
      const date =
        headers.find((h) => h.name?.toLowerCase() === "date")?.value ?? null;
      const body =
        extractGmailText(detail.payload) || detail.snippet || "";

      const created = await createTask(params.db, ctx, {
        title: cleanEmailTaskTitle(subject),
        description: buildEmailTaskDescription({ from, date, body }),
        tags: ["email", "gmail"],
      });
      result.created += 1;
      result.titles.push(created.task.title);

      await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(msg.id)}/modify`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ removeLabelIds: ["UNREAD"] }),
          signal: AbortSignal.timeout(10_000),
        }
      ).catch(() => undefined);
    } catch (error) {
      result.errors.push(
        error instanceof Error ? error.message : "Failed to import Gmail message"
      );
    }
  }

  return result;
}

export async function syncOutlookToTasks(params: {
  db: PlanningDb;
  userId: string;
  connection: IntegrationConnection;
  timezone: string;
}): Promise<MailSyncResult> {
  const accessToken = await getAccessToken(params);
  const listUrl = new URL(
    "https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages"
  );
  listUrl.searchParams.set("$filter", "isRead eq false");
  listUrl.searchParams.set("$top", "25");
  listUrl.searchParams.set(
    "$select",
    "id,subject,from,receivedDateTime,bodyPreview,body"
  );

  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!listRes.ok) {
    const err = (await listRes.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    throw new Error(
      `Outlook sync failed: ${err?.error?.message ?? `status ${listRes.status}`}`
    );
  }
  const list = (await listRes.json()) as {
    value?: Array<{
      id: string;
      subject?: string;
      receivedDateTime?: string;
      bodyPreview?: string;
      body?: { content?: string };
      from?: { emailAddress?: { name?: string; address?: string } };
    }>;
  };

  const result: MailSyncResult = { created: 0, titles: [], errors: [] };
  const ctx: ActorContext = {
    userId: params.userId,
    actor: "integration",
    timezone: params.timezone,
  };

  for (const msg of list.value ?? []) {
    const subject = msg.subject ?? "";
    if (!/innet/i.test(subject)) continue;
    try {
      const from = msg.from?.emailAddress
        ? `${msg.from.emailAddress.name ?? ""} <${msg.from.emailAddress.address ?? ""}>`.trim()
        : "";
      const body = (msg.body?.content ?? msg.bodyPreview ?? "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      const created = await createTask(params.db, ctx, {
        title: cleanEmailTaskTitle(subject),
        description: buildEmailTaskDescription({
          from,
          date: msg.receivedDateTime ?? null,
          body,
        }),
        tags: ["email", "outlook"],
      });
      result.created += 1;
      result.titles.push(created.task.title);

      await fetch(
        `https://graph.microsoft.com/v1.0/me/messages/${encodeURIComponent(msg.id)}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ isRead: true }),
          signal: AbortSignal.timeout(10_000),
        }
      ).catch(() => undefined);
    } catch (error) {
      result.errors.push(
        error instanceof Error
          ? error.message
          : "Failed to import Outlook message"
      );
    }
  }

  return result;
}

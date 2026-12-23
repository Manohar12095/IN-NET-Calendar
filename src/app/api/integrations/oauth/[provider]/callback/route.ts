import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSiteUrl } from "@/lib/integrations/catalog";
import { verifyOAuthState } from "@/lib/integrations/crypto";
import {
  exchangeOAuthCode,
  hasRequiredOAuthScopes,
} from "@/lib/integrations/email";
import {
  decryptConnectionSecrets,
  encryptConnectionSecrets,
  loadHubState,
  newId,
  nowIso,
  pushActivity,
  saveHubState,
} from "@/lib/integrations/store";
import type { IntegrationConnection } from "@/lib/integrations/types";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ provider: string }>;
}

function uniqueName(
  connections: IntegrationConnection[],
  base: string
): string {
  const taken = new Set(connections.map((c) => c.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let i = 2; i < 100; i += 1) {
    const candidate = `${base} (${i})`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${base} (${Date.now()})`;
}

export async function GET(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const siteUrl = getSiteUrl(new URL(request.url).origin);
  const { provider } = await context.params;
  const redirect = (query: string): NextResponse =>
    NextResponse.redirect(new URL(`/integrations?${query}`, siteUrl));

  if (provider !== "gmail" && provider !== "outlook") {
    return redirect("oauth_error=unsupported_provider");
  }

  const url = new URL(request.url);
  if (url.searchParams.get("error")) {
    return redirect(`oauth_error=denied&provider=${provider}`);
  }
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) {
    return redirect(`oauth_error=missing_code&provider=${provider}`);
  }

  const verified = verifyOAuthState(state, provider);
  if (!verified) {
    return redirect(`oauth_error=invalid_state&provider=${provider}`);
  }

  try {
    const result = await exchangeOAuthCode({ provider, code, origin: siteUrl });
    if (!hasRequiredOAuthScopes(provider, result.scope)) {
      return redirect(`oauth_error=insufficient_scope&provider=${provider}`);
    }
    const admin = createSupabaseAdminClient();
    const hub = await loadHubState(admin, verified.userId);
    const timestamp = nowIso();

    let connection = hub.connections.find(
      (c) => c.provider === provider && c.config.email === result.email
    );

    if (connection) {
      const existingSecrets = decryptConnectionSecrets(connection);
      const refreshToken =
        result.refreshToken ??
        (typeof existingSecrets.refresh_token === "string"
          ? existingSecrets.refresh_token
          : null);
      connection.secrets_enc = encryptConnectionSecrets({
        access_token: result.accessToken,
        refresh_token: refreshToken,
        scope: result.scope,
      });
      connection.config = {
        ...connection.config,
        email: result.email,
        ...(result.name ? { name: result.name } : {}),
        token_expires_at: result.expiresAt,
      };
      connection.status = "connected";
      connection.enabled = true;
      connection.last_error = null;
      connection.external_id = result.email;
      connection.external_label = result.name ?? result.email;
      connection.linked_at = connection.linked_at ?? timestamp;
      connection.updated_at = timestamp;
    } else {
      connection = {
        id: newId(),
        provider,
        name: uniqueName(hub.connections, result.email),
        status: "connected",
        enabled: true,
        config: {
          email: result.email,
          ...(result.name ? { name: result.name } : {}),
          token_expires_at: result.expiresAt,
        },
        secrets_enc: encryptConnectionSecrets({
          access_token: result.accessToken,
          refresh_token: result.refreshToken,
          scope: result.scope,
        }),
        external_id: result.email,
        external_label: result.name ?? result.email,
        link_code_hash: null,
        link_code_expires_at: null,
        linked_at: timestamp,
        deliver_reminders: true,
        last_error: null,
        last_event_at: null,
        created_at: timestamp,
        updated_at: timestamp,
      };
      hub.connections.push(connection);
    }

    pushActivity(hub, {
      type: "link",
      provider: connection.name,
      summary: `Connected ${provider === "gmail" ? "Gmail" : "Outlook"} (${result.email})`,
      detail:
        "Reminder email delivery and inbox-to-task sync are ready. Use Test or Sync on the connection card.",
      status: "ok",
    });
    await saveHubState(admin, verified.userId, hub);

    return redirect(`connected=${provider}`);
  } catch (error) {
    console.error("OAuth callback failed:", error);
    return redirect(`oauth_error=exchange_failed&provider=${provider}`);
  }
}

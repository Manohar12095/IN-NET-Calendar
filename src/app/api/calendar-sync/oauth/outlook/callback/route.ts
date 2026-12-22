import { NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/env";
import {
  getOutlookCalendarOAuthConfig,
  listOutlookCalendars,
} from "@/lib/calendar-sync/outlook-calendar";
import { syncExternalCalendarConnection } from "@/lib/calendar-sync/sync-runner";
import { encryptJson, verifyOAuthState } from "@/lib/integrations/crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const siteUrl = getPublicEnv().siteUrl;
  const url = new URL(request.url);
  const error = url.searchParams.get("error");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  if (error) {
    return NextResponse.redirect(
      new URL(`/integrations?calendar_error=${encodeURIComponent(error)}`, siteUrl)
    );
  }
  if (!code || !state) {
    return NextResponse.redirect(
      new URL("/integrations?calendar_error=missing_code", siteUrl)
    );
  }

  const verified = verifyOAuthState(state, "outlook_calendar");
  if (!verified) {
    return NextResponse.redirect(
      new URL("/integrations?calendar_error=invalid_state", siteUrl)
    );
  }

  const cfg = getOutlookCalendarOAuthConfig(siteUrl);
  if (!cfg) {
    return NextResponse.redirect(
      new URL("/integrations?calendar_error=missing_outlook_config", siteUrl)
    );
  }

  const tokenRes = await fetch(
    "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        code,
        redirect_uri: cfg.redirectUri,
        grant_type: "authorization_code",
      }),
    }
  );

  if (!tokenRes.ok) {
    return NextResponse.redirect(
      new URL("/integrations?calendar_error=exchange_failed", siteUrl)
    );
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  };

  let email = "outlook-user@outlook.com";
  let displayName: string | null = null;
  try {
    const meRes = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (meRes.ok) {
      const me = (await meRes.json()) as {
        mail?: string;
        userPrincipalName?: string;
        displayName?: string;
      };
      email = me.mail || me.userPrincipalName || email;
      displayName = me.displayName ?? null;
    }
  } catch {
    // Non-fatal
  }

  const admin = createSupabaseAdminClient();
  const { data: conn } = await admin
    .from("external_calendar_connections")
    .upsert(
      {
        user_id: verified.userId,
        provider: "outlook_calendar",
        account_email: email,
        display_name: displayName,
        secrets_enc: encryptJson({
          accessToken: tokenJson.access_token,
          refreshToken: tokenJson.refresh_token ?? null,
          expiresAt: Date.now() + (tokenJson.expires_in ?? 3500) * 1000,
        }),
        scopes: tokenJson.scope ?? cfg.scopes,
        status: "connected",
        last_error: null,
      },
      { onConflict: "user_id,provider,account_email" }
    )
    .select("id")
    .single();

  if (conn) {
    try {
      const cals = await listOutlookCalendars(tokenJson.access_token);
      for (const oc of cals.slice(0, 15)) {
        await admin.from("external_calendar_mappings").upsert(
          {
            user_id: verified.userId,
            connection_id: conn.id,
            external_calendar_id: oc.id,
            external_calendar_name: oc.name || "Outlook Calendar",
            sync_direction: oc.canEdit ? "two_way" : "read_only",
            sync_enabled: Boolean(oc.isDefaultCalendar),
          },
          { onConflict: "connection_id,external_calendar_id" }
        );
      }
      await syncExternalCalendarConnection(conn.id).catch(() => {});
    } catch {
      // Non-fatal
    }
  }

  return NextResponse.redirect(
    new URL("/integrations?calendar_connected=outlook_calendar", siteUrl)
  );
}

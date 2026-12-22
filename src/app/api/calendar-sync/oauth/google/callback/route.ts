import { NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/env";
import {
  getGoogleCalendarOAuthConfig,
  listGoogleCalendars,
} from "@/lib/calendar-sync/google-calendar";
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

  const verified = verifyOAuthState(state, "google_calendar");
  if (!verified) {
    return NextResponse.redirect(
      new URL("/integrations?calendar_error=invalid_state", siteUrl)
    );
  }

  const cfg = getGoogleCalendarOAuthConfig(siteUrl);
  if (!cfg) {
    return NextResponse.redirect(
      new URL("/integrations?calendar_error=missing_google_config", siteUrl)
    );
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      code,
      redirect_uri: cfg.redirectUri,
      grant_type: "authorization_code",
    }),
  });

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

  let email = "google-user@gmail.com";
  let displayName: string | null = null;
  try {
    const profileRes = await fetch(
      "https://www.googleapis.com/oauth2/v2/userinfo",
      { headers: { Authorization: `Bearer ${tokenJson.access_token}` } }
    );
    if (profileRes.ok) {
      const pJson = (await profileRes.json()) as { email?: string; name?: string };
      if (pJson.email) email = pJson.email;
      displayName = pJson.name ?? null;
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
        provider: "google_calendar",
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
      const cals = await listGoogleCalendars(tokenJson.access_token);
      for (const gc of cals.slice(0, 15)) {
        await admin.from("external_calendar_mappings").upsert(
          {
            user_id: verified.userId,
            connection_id: conn.id,
            external_calendar_id: gc.id,
            external_calendar_name: gc.summary || "Google Calendar",
            sync_direction: gc.accessRole === "owner" || gc.accessRole === "writer" ? "two_way" : "read_only",
            sync_enabled: Boolean(gc.primary),
          },
          { onConflict: "connection_id,external_calendar_id" }
        );
      }
      await syncExternalCalendarConnection(conn.id).catch(() => {});
    } catch {
      // Initial list/sync non-fatal; user can manage mappings in UI
    }
  }

  return NextResponse.redirect(
    new URL("/integrations?calendar_connected=google_calendar", siteUrl)
  );
}

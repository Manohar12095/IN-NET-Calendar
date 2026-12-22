import { NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/env";
import { getGoogleCalendarOAuthConfig } from "@/lib/calendar-sync/google-calendar";
import { signOAuthState } from "@/lib/integrations/crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const siteUrl = getPublicEnv().siteUrl;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/login", siteUrl));
  }

  const cfg = getGoogleCalendarOAuthConfig(siteUrl);
  if (!cfg) {
    return NextResponse.redirect(
      new URL("/integrations?calendar_error=missing_google_config", siteUrl)
    );
  }

  const state = signOAuthState(user.id, "google_calendar");
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", cfg.clientId);
  authUrl.searchParams.set("redirect_uri", cfg.redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", cfg.scopes);
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");
  authUrl.searchParams.set("state", state);

  return NextResponse.redirect(authUrl);
}

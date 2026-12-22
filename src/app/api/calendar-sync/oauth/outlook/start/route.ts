import { NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/env";
import { getOutlookCalendarOAuthConfig } from "@/lib/calendar-sync/outlook-calendar";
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

  const cfg = getOutlookCalendarOAuthConfig(siteUrl);
  if (!cfg) {
    return NextResponse.redirect(
      new URL("/integrations?calendar_error=missing_outlook_config", siteUrl)
    );
  }

  const state = signOAuthState(user.id, "outlook_calendar");
  const authUrl = new URL(
    "https://login.microsoftonline.com/common/oauth2/v2.0/authorize"
  );
  authUrl.searchParams.set("client_id", cfg.clientId);
  authUrl.searchParams.set("redirect_uri", cfg.redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("response_mode", "query");
  authUrl.searchParams.set("scope", cfg.scopes);
  authUrl.searchParams.set("state", state);

  return NextResponse.redirect(authUrl);
}

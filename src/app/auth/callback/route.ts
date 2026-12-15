import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseRouteHandlerClient } from "@/lib/supabase/server";
import {
  buildAuthRedirectUrl,
  buildLoginErrorRedirectUrl,
  getSafeRedirectPath,
} from "@/lib/auth-redirect";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const oauthError = searchParams.get("error");
  const oauthErrorDescription = searchParams.get("error_description");
  const code = searchParams.get("code");
  const next = getSafeRedirectPath(searchParams.get("next"), "/dashboard");

  if (oauthError) {
    return NextResponse.redirect(
      buildLoginErrorRedirectUrl(
        request,
        oauthError === "access_denied" ? "access_denied" : "oauth_error",
        oauthErrorDescription
      )
    );
  }

  if (!code) {
    return NextResponse.redirect(
      buildLoginErrorRedirectUrl(request, "auth_callback_failed")
    );
  }

  const { supabase, applyCookies } = createSupabaseRouteHandlerClient(request);
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return applyCookies(
      NextResponse.redirect(
        buildLoginErrorRedirectUrl(
          request,
          "auth_callback_failed",
          error.message
        )
      )
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user && next !== "/reset-password") {
    const { data: profile } = await supabase
      .from("profiles")
      .select("onboarded_at")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile?.onboarded_at) {
      return applyCookies(
        NextResponse.redirect(buildAuthRedirectUrl(request, "/onboarding"))
      );
    }
  }

  return applyCookies(
    NextResponse.redirect(buildAuthRedirectUrl(request, next))
  );
}

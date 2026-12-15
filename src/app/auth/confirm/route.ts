import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseRouteHandlerClient } from "@/lib/supabase/server";
import {
  buildAuthRedirectUrl,
  buildLoginErrorRedirectUrl,
  getSafeRedirectPath,
} from "@/lib/auth-redirect";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const typeParam = searchParams.get("type");
  const next = getSafeRedirectPath(searchParams.get("next"), "/dashboard");

  const { supabase, applyCookies } = createSupabaseRouteHandlerClient(request);

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return applyCookies(
        NextResponse.redirect(
          buildLoginErrorRedirectUrl(
            request,
            "verification_failed",
            error.message
          )
        )
      );
    }
  } else if (
    tokenHash &&
    typeParam &&
    ALLOWED_OTP_TYPES.has(typeParam as EmailOtpType)
  ) {
    const { error } = await supabase.auth.verifyOtp({
      type: typeParam as EmailOtpType,
      token_hash: tokenHash,
    });
    if (error) {
      return applyCookies(
        NextResponse.redirect(
          buildLoginErrorRedirectUrl(
            request,
            "verification_failed",
            error.message
          )
        )
      );
    }
  } else {
    return NextResponse.redirect(
      buildLoginErrorRedirectUrl(request, "verification_failed")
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

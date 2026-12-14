import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  buildAuthRedirectUrl,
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
  const tokenHash = searchParams.get("token_hash");
  const typeParam = searchParams.get("type");
  const next = getSafeRedirectPath(searchParams.get("next"), "/dashboard");

  if (
    !tokenHash ||
    !typeParam ||
    !ALLOWED_OTP_TYPES.has(typeParam as EmailOtpType)
  ) {
    return NextResponse.redirect(
      buildAuthRedirectUrl(request, "/login?error=verification_failed")
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({
    type: typeParam as EmailOtpType,
    token_hash: tokenHash,
  });

  if (error) {
    return NextResponse.redirect(
      buildAuthRedirectUrl(request, "/login?error=verification_failed")
    );
  }

  return NextResponse.redirect(buildAuthRedirectUrl(request, next));
}

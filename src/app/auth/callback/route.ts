import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  buildAuthRedirectUrl,
  getSafeRedirectPath,
} from "@/lib/auth-redirect";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const next = getSafeRedirectPath(searchParams.get("next"), "/dashboard");

  if (!code) {
    return NextResponse.redirect(
      buildAuthRedirectUrl(request, "/login?error=auth_callback_failed")
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(
      buildAuthRedirectUrl(request, "/login?error=auth_callback_failed")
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
      return NextResponse.redirect(buildAuthRedirectUrl(request, "/onboarding"));
    }
  }

  return NextResponse.redirect(buildAuthRedirectUrl(request, next));
}

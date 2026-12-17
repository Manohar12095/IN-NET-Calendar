import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getOAuthEnv, getSiteUrl } from "@/lib/integrations/catalog";
import { signOAuthState } from "@/lib/integrations/crypto";
import { buildOAuthAuthorizeUrl } from "@/lib/integrations/email";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ provider: string }>;
}

export async function GET(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const siteUrl = getSiteUrl(new URL(request.url).origin);
  const { provider } = await context.params;
  const fail = (code: string): NextResponse =>
    NextResponse.redirect(
      new URL(
        `/integrations?oauth_error=${encodeURIComponent(code)}&provider=${encodeURIComponent(provider)}`,
        siteUrl
      )
    );

  if (provider !== "gmail" && provider !== "outlook") {
    return fail("unsupported_provider");
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(
      new URL("/login?next=%2Fintegrations", siteUrl)
    );
  }

  const env = getOAuthEnv(provider, siteUrl);
  if (!env.configured) {
    return fail("missing_config");
  }

  try {
    const state = signOAuthState(user.id, provider);
    const { url } = buildOAuthAuthorizeUrl({ provider, state, origin: siteUrl });
    return NextResponse.redirect(url);
  } catch (error) {
    console.error("OAuth start failed:", error);
    return fail("start_failed");
  }
}

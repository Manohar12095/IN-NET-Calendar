import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";
import type { Database } from "@/types/database";

const PUBLIC_AUTH_PREFIXES = [
  "/login",
  "/forgot-password",
  "/auth/callback",
  "/auth/confirm",
];

const API_KEY_AUTH_PREFIXES = [
  "/api/v1",
  "/api/mcp",
  "/api/agents/register",
  "/api/agents/redeem",
  "/api/cron/reminders",
  "/api/feed/ics",
  "/api/integrations/telegram/webhook",
  "/api/integrations/whatsapp/webhook",
  "/api/integrations/oauth",
  "/api/inbound",
];

const PUBLIC_VIEWABLE_PATHS = [
  "/docs",
  "/privacy",
  "/sw.js",
  "/manifest.webmanifest",
  "/icon.svg",
];

export function isPublicViewablePath(pathname: string): boolean {
  return PUBLIC_VIEWABLE_PATHS.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function isPublicAuthPath(pathname: string): boolean {
  return PUBLIC_AUTH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function isApiKeyPath(pathname: string): boolean {
  return API_KEY_AUTH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/**
 * Resolve the browser-facing origin from forwarding headers instead of
 * request.nextUrl, whose hostname can be the local bind address (localhost)
 * rather than the host the user actually visited (127.0.0.1, preview alias,
 * or custom domain). Relative same-origin redirects then keep working under
 * proxies and CSP.
 */
export function resolveRequestOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const hostHeader = forwardedHost ?? request.headers.get("host");
  const host = hostHeader?.split(",")[0]?.trim();
  if (!host) return request.nextUrl.origin;

  const forwardedProto = request.headers.get("x-forwarded-proto");
  const protocol =
    forwardedProto?.split(",")[0]?.trim() ||
    request.nextUrl.protocol.replace(/:$/, "") ||
    "https";
  return `${protocol}://${host}`;
}

function buildRedirectUrl(
  request: NextRequest,
  pathname: string,
  search?: Record<string, string>
): URL {
  const url = new URL(pathname, resolveRequestOrigin(request));
  if (search) {
    for (const [key, value] of Object.entries(search)) {
      url.searchParams.set(key, value);
    }
  }
  return url;
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const pathname = request.nextUrl.pathname;

  if (pathname === "/api/health" || isApiKeyPath(pathname)) {
    return NextResponse.next({ request });
  }

  if (isPublicViewablePath(pathname)) {
    return NextResponse.next({ request });
  }

  if (!isSupabaseConfigured()) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Supabase environment variables are not configured." },
        { status: 503 }
      );
    }
    if (isPublicAuthPath(pathname) || pathname === "/") {
      if (pathname === "/") {
        return NextResponse.redirect(buildRedirectUrl(request, "/login"));
      }
      return NextResponse.next({ request });
    }

    return NextResponse.redirect(buildRedirectUrl(request, "/login"));
  }

  let response = NextResponse.next({ request });
  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (pathname.startsWith("/api/")) {
    return response;
  }

  const redirectWithCookies = (targetUrl: URL): NextResponse => {
    const redirectResponse = NextResponse.redirect(targetUrl);
    for (const cookie of response.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    return redirectResponse;
  };

  if (pathname === "/") {
    return redirectWithCookies(
      buildRedirectUrl(request, user ? "/dashboard" : "/login")
    );
  }

  if (!user && !isPublicAuthPath(pathname)) {
    if (pathname === "/reset-password") {
      return redirectWithCookies(
        buildRedirectUrl(request, "/forgot-password", {
          error: "recovery_required",
        })
      );
    }

    return redirectWithCookies(
      buildRedirectUrl(
        request,
        "/login",
        pathname !== "/dashboard" ? { next: pathname } : undefined
      )
    );
  }

  if (user && isPublicAuthPath(pathname) && !pathname.startsWith("/auth/")) {
    return redirectWithCookies(buildRedirectUrl(request, "/dashboard"));
  }

  return response;
}

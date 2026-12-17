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
        const url = request.nextUrl.clone();
        url.pathname = "/login";
        return NextResponse.redirect(url);
      }
      return NextResponse.next({ request });
    }

    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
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
    const url = request.nextUrl.clone();
    url.pathname = user ? "/dashboard" : "/login";
    return redirectWithCookies(url);
  }

  if (!user && !isPublicAuthPath(pathname)) {
    if (pathname === "/reset-password") {
      const url = request.nextUrl.clone();
      url.pathname = "/forgot-password";
      url.searchParams.set("error", "recovery_required");
      return redirectWithCookies(url);
    }

    const url = request.nextUrl.clone();
    url.pathname = "/login";
    if (pathname !== "/dashboard") {
      url.searchParams.set("next", pathname);
    }
    return redirectWithCookies(url);
  }

  if (user && isPublicAuthPath(pathname) && !pathname.startsWith("/auth/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return redirectWithCookies(url);
  }

  return response;
}

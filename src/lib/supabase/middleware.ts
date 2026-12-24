import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";
import { getPortalConfig } from "@/lib/admin/portal-config";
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
  "/api/cron",
  "/api/feed/ics",
  "/api/integrations/telegram/webhook",
  "/api/integrations/whatsapp/webhook",
  "/api/integrations/oauth",
  "/api/inbound",
  "/api/enquiries",
  "/api/analytics/visit",
  "/api/consent",
  "/api/public",
  "/api/geography",
  "/api/calendar-sync/oauth",
  "/api/admin",
];

const PUBLIC_VIEWABLE_PATHS = [
  "/docs",
  "/pricing",
  "/privacy",
  "/terms",
  "/cookies",
  "/refund-policy",
  "/acceptable-use",
  "/security",
  "/support",
  "/status",
  "/blog",
  "/faq",
  "/contact",
  "/p",
  "/book",
  "/maintenance",
  "/sitemap.xml",
  "/robots.txt",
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

  if (pathname === "/api/health" || pathname.startsWith("/api/admin")) {
    return NextResponse.next({ request });
  }

  const portalConfig = await getPortalConfig();
  const secretPortalPrefix = `/${portalConfig.adminPortalSlug}`;
  const isSecretPortalRoute =
    pathname === secretPortalPrefix || pathname.startsWith(`${secretPortalPrefix}/`);
  const isHardcodedAdminRoute =
    pathname === "/admin" || pathname.startsWith("/admin/");

  // Hide /admin completely when portal slug differs from 'admin'
  if (isHardcodedAdminRoute && portalConfig.adminPortalSlug !== "admin") {
    return new NextResponse(
      "<!doctype html><html><head><title>404 Not Found</title></head><body><h1>404 - Page Not Found</h1></body></html>",
      {
        status: 404,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          "x-robots-tag": "noindex, nofollow",
        },
      }
    );
  }

  if (isSecretPortalRoute) {
    return NextResponse.next({ request });
  }

  // Machine/API-key callers (cron, webhooks, OAuth callbacks, inbound,
  // public APIs) and admin APIs must remain reachable during maintenance so
  // integrations keep working and administrators can disable maintenance.
  if (isApiKeyPath(pathname)) {
    return NextResponse.next({ request });
  }

  // Maintenance mode check (public pages only; secret portal already bypassed)
  if (portalConfig.maintenanceMode.enabled && pathname !== "/maintenance") {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        {
          error: portalConfig.maintenanceMode.message,
          expected_restore: portalConfig.maintenanceMode.expected_restore,
        },
        { status: 503 }
      );
    }
    return NextResponse.rewrite(new URL("/maintenance", request.url), {
      status: 503,
    });
  }

  if (!isSupabaseConfigured()) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Supabase environment variables are not configured." },
        { status: 503 }
      );
    }
    if (
      isPublicAuthPath(pathname) ||
      isPublicViewablePath(pathname) ||
      (pathname === "/" && portalConfig.publicHomeMode === "cms_home")
    ) {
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

  if (pathname.startsWith("/api/") || isPublicViewablePath(pathname)) {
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
    if (user) {
      return redirectWithCookies(buildRedirectUrl(request, "/dashboard"));
    }
    if (portalConfig.publicHomeMode === "redirect_login") {
      return redirectWithCookies(buildRedirectUrl(request, "/login"));
    }
    return response;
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

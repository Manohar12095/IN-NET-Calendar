import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

export async function createSupabaseServerClient(): Promise<
  ReturnType<typeof createServerClient<Database>>
> {
  const cookieStore = await cookies();
  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();

  return createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Component renders cannot mutate cookies directly;
          // middleware handles session cookie refreshes.
        }
      },
    },
  });
}

/**
 * Route-handler Supabase client that buffers Set-Cookie headers so they can be
 * attached explicitly onto returned NextResponse.redirect() responses.
 */
export function createSupabaseRouteHandlerClient(request: NextRequest): {
  supabase: ReturnType<typeof createServerClient<Database>>;
  applyCookies: <T extends NextResponse>(response: T) => T;
} {
  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();
  const merged = new Map<string, string>();
  for (const cookie of request.cookies.getAll()) {
    merged.set(cookie.name, cookie.value);
  }
  const pending = new Map<
    string,
    { name: string; value: string; options: CookieOptions }
  >();

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return Array.from(merged.entries()).map(([name, value]) => ({
          name,
          value,
        }));
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          merged.set(name, value);
          pending.set(name, { name, value, options });
        }
      },
    },
  });

  return {
    supabase,
    applyCookies<T extends NextResponse>(response: T): T {
      for (const { name, value, options } of pending.values()) {
        response.cookies.set(name, value, options);
      }
      return response;
    },
  };
}

import { isSupabaseConfigured } from "@/lib/env";
import { noStoreJson } from "@/lib/security/request-guard";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return noStoreJson({
    ok: true,
    service: "in-net-calendar",
    supabaseConfigured: isSupabaseConfigured(),
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "unknown",
    timestamp: new Date().toISOString(),
  });
}

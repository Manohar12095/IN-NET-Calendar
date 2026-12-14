import { z } from "zod";

const PLACEHOLDER_URL = "https://your-project-ref.supabase.co";
const PLACEHOLDER_KEYS = new Set([
  "your-supabase-anon-key",
  "your-supabase-publishable-key",
]);

const publicEnvSchema = z.object({
  siteUrl: z.string().url(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  supabasePublicKey: z.string().min(1),
});

export interface PublicEnv {
  siteUrl: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
}

function readSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit;

  const prodDomain =
    process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (prodDomain) return `https://${prodDomain}`;

  const previewDomain = process.env.NEXT_PUBLIC_VERCEL_URL?.trim();
  if (previewDomain) return `https://${previewDomain}`;

  return "http://localhost:3000";
}

function readSupabasePublicKey(): string | undefined {
  // Access literal process.env.NEXT_PUBLIC_* keys so Next.js inlines them in client bundles.
  const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (publishable && !PLACEHOLDER_KEYS.has(publishable)) {
    return publishable;
  }
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (anon && !PLACEHOLDER_KEYS.has(anon)) {
    return anon;
  }
  return undefined;
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publicKey = readSupabasePublicKey();

  if (!url || !publicKey || url === PLACEHOLDER_URL) {
    return false;
  }

  return publicEnvSchema.safeParse({
    siteUrl: readSiteUrl(),
    NEXT_PUBLIC_SUPABASE_URL: url,
    supabasePublicKey: publicKey,
  }).success;
}

export function getPublicEnv(): PublicEnv {
  const parsed = publicEnvSchema.safeParse({
    siteUrl: readSiteUrl(),
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim(),
    supabasePublicKey: readSupabasePublicKey(),
  });

  if (!parsed.success) {
    throw new Error(
      "Missing or invalid Supabase public environment variables. Check .env.local against .env.example."
    );
  }

  return {
    siteUrl: parsed.data.siteUrl,
    supabaseUrl: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: parsed.data.supabasePublicKey,
  };
}

export function getServiceRoleKey(): string {
  const key = (
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  )?.trim();
  if (
    !key ||
    key === "your-supabase-service-role-key" ||
    key === "your-supabase-secret-key"
  ) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) is not configured in the server environment."
    );
  }
  return key;
}

import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  profileOnboardingSchema,
  profileUpdateSchema,
} from "@/lib/schemas/profile";
import {
  checkSlidingWindowRateLimit,
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";

const PROFILE_RATE_LIMIT = 30;
const RATE_WINDOW_MS = 60_000;

export async function POST(request: Request): Promise<Response> {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return noStoreJson({ error: "Unauthorized" }, { status: 401 });
  }

  const rate = checkSlidingWindowRateLimit(
    `profile:${user.id}`,
    PROFILE_RATE_LIMIT,
    RATE_WINDOW_MS
  );
  if (!rate.allowed) {
    return noStoreJson(
      { error: "Too many profile updates. Please slow down." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSeconds),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  const bodyResult = await parseJsonBodyWithLimit(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = profileOnboardingSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        name: parsed.data.name,
        timezone: parsed.data.timezone,
        onboarded_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    )
    .select("*")
    .single();

  if (error) {
    console.error("Profile onboarding upsert failed:", error);
    return noStoreJson(
      { error: "Unable to save profile right now." },
      { status: 500 }
    );
  }

  return noStoreJson(
    { profile: data },
    { headers: { "X-RateLimit-Remaining": String(rate.remaining) } }
  );
}

export async function PATCH(request: Request): Promise<Response> {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return noStoreJson({ error: "Unauthorized" }, { status: 401 });
  }

  const rate = checkSlidingWindowRateLimit(
    `profile:${user.id}`,
    PROFILE_RATE_LIMIT,
    RATE_WINDOW_MS
  );
  if (!rate.allowed) {
    return noStoreJson(
      { error: "Too many profile updates. Please slow down." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSeconds),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  const bodyResult = await parseJsonBodyWithLimit(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = profileUpdateSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const updatePayload: {
    name: string;
    timezone: string;
    avatar_url?: string | null;
  } = {
    name: parsed.data.name,
    timezone: parsed.data.timezone,
  };

  if (parsed.data.avatar_url !== undefined) {
    updatePayload.avatar_url =
      parsed.data.avatar_url === "" ? null : parsed.data.avatar_url;
  }

  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        ...updatePayload,
      },
      { onConflict: "id" }
    )
    .select("*")
    .single();

  if (error) {
    console.error("Profile update failed:", error);
    return noStoreJson(
      { error: "Unable to update profile right now." },
      { status: 500 }
    );
  }

  return noStoreJson(
    { profile: data },
    { headers: { "X-RateLimit-Remaining": String(rate.remaining) } }
  );
}

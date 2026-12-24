import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  profileOnboardingSchema,
  profileUpdateSchema,
} from "@/lib/schemas/profile";
import { checkRateLimit } from "@/lib/security/distributed-rate-limit";
import {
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

  const rate = await checkRateLimit(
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
        language: parsed.data.language ?? "en",
        country_code: parsed.data.country_code ?? null,
        state_code: parsed.data.admin1_code ?? null,
        district_name: parsed.data.district_name ?? null,
        city_name: parsed.data.city ?? null,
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

  // Persist regional personalization defaults cleanly via admin client
  try {
    const admin = createSupabaseAdminClient();
    await admin.from("user_location_preferences").upsert(
      {
        user_id: user.id,
        country_code: parsed.data.country_code ?? null,
        country_name: parsed.data.country_name ?? null,
        admin1_code: parsed.data.admin1_code ?? null,
        state_name: parsed.data.state_name ?? null,
        district_name: parsed.data.district_name ?? null,
        city: parsed.data.city ?? null,
        time_zone: parsed.data.timezone,
        location_permission_status: parsed.data.location_permission_status ?? "manual",
        source_kind:
          parsed.data.location_permission_status === "granted"
            ? "device_assisted"
            : "user_selected",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );

    await admin.from("consent_records").insert({
      user_id: user.id,
      consent_type: "location_device",
      granted: parsed.data.location_permission_status === "granted",
      purpose: "Regional holiday, festival, and nearby event personalization",
    });

    const { count } = await admin
      .from("user_calendars")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    if ((count ?? 0) === 0) {
      await admin.from("user_calendars").insert({
        user_id: user.id,
        name: "Personal",
        calendar_kind: "personal",
        color: "#6366f1",
        is_default: true,
        is_visible: true,
      });
    }
  } catch {
    // Non-fatal if migrations 0008-0010 are not yet run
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

  const rate = await checkRateLimit(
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
    language?: string;
    username?: string | null;
  } = {
    name: parsed.data.name,
    timezone: parsed.data.timezone,
  };

  if (parsed.data.avatar_url !== undefined) {
    updatePayload.avatar_url =
      parsed.data.avatar_url === "" ? null : parsed.data.avatar_url;
  }
  if (parsed.data.language !== undefined) {
    updatePayload.language = parsed.data.language;
  }
  if (parsed.data.username !== undefined) {
    updatePayload.username = parsed.data.username;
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

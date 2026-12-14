import { createSupabaseServerClient } from "@/lib/supabase/server";
import { settingsUpdateSchema } from "@/lib/schemas/settings";
import {
  checkSlidingWindowRateLimit,
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";

const SETTINGS_RATE_LIMIT = 45;
const RATE_WINDOW_MS = 60_000;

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
    `settings:${user.id}`,
    SETTINGS_RATE_LIMIT,
    RATE_WINDOW_MS
  );
  if (!rate.allowed) {
    return noStoreJson(
      { error: "Too many settings updates. Please slow down." },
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

  const parsed = settingsUpdateSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return noStoreJson(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("settings")
    .upsert(
      {
        user_id: user.id,
        ...parsed.data,
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();

  if (error) {
    console.error("Settings update failed:", error);
    return noStoreJson(
      { error: "Unable to save preferences right now." },
      { status: 500 }
    );
  }

  return noStoreJson(
    { settings: data },
    { headers: { "X-RateLimit-Remaining": String(rate.remaining) } }
  );
}

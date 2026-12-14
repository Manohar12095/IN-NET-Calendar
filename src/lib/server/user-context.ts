import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ProfileRow, SettingsRow } from "@/types/database";

export interface AuthenticatedUserContext {
  user: User;
  profile: ProfileRow;
  settings: SettingsRow;
}

async function fetchAuthenticatedUserContext(): Promise<AuthenticatedUserContext | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const [{ data: existingProfile }, { data: existingSettings }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("settings")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

  let profile = existingProfile;
  if (!profile) {
    const metadata = user.user_metadata as Record<string, unknown> | undefined;
    const rawName =
      typeof metadata?.full_name === "string"
        ? metadata.full_name
        : typeof metadata?.name === "string"
          ? metadata.name
          : null;
    const rawAvatar =
      typeof metadata?.avatar_url === "string" ? metadata.avatar_url : null;

    const { data: insertedProfile, error: profileInsertError } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          name: rawName,
          avatar_url: rawAvatar,
          timezone: "UTC",
        },
        { onConflict: "id" }
      )
      .select("*")
      .single();

    if (profileInsertError || !insertedProfile) {
      throw new Error("Failed to initialize user profile.");
    }
    profile = insertedProfile;
  }

  let settings = existingSettings;
  if (!settings) {
    const { data: insertedSettings, error: settingsInsertError } =
      await supabase
        .from("settings")
        .upsert({ user_id: user.id }, { onConflict: "user_id" })
        .select("*")
        .single();

    if (settingsInsertError || !insertedSettings) {
      throw new Error("Failed to initialize user settings.");
    }
    settings = insertedSettings;
  }

  return { user, profile, settings };
}

// React.cache deduplicates calls across layout.tsx and nested page RSCs per request.
export const getAuthenticatedUserContext = cache(fetchAuthenticatedUserContext);

import { isSupabaseConfigured } from "@/lib/env";
import { LoginShell } from "@/components/auth/LoginShell";
import { HumanAuthForms } from "@/components/auth/HumanAuthForms";

interface LoginPageProps {
  searchParams: Promise<{
    next?: string;
    error?: string;
    error_description?: string;
    mode?: string;
  }>;
}

const ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed: "Google or email sign-in could not be completed. Try again.",
  verification_failed: "Email verification link is invalid or expired.",
  access_denied:
    "Google sign-in was cancelled or blocked. If your Google Auth app is still in Testing mode, publish it or add your email under Google Auth Platform -> Audience -> Test users.",
  oauth_error: "Google sign-in returned an error. Check your OAuth configuration and try again.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const supabaseConfigured = isSupabaseConfigured();
  const baseMessage = params.error
    ? ERROR_MESSAGES[params.error] ?? "Authentication failed. Try again."
    : undefined;
  const cleanedDescription = params.error_description
    ?.replace(/[\x00-\x1f\x7f]/g, " ")
    .trim()
    .slice(0, 200);
  const initialError = baseMessage
    ? cleanedDescription &&
      (params.error === "oauth_error" ||
        params.error === "auth_callback_failed" ||
        params.error === "verification_failed")
      ? `${baseMessage} (${cleanedDescription})`
      : baseMessage
    : undefined;

  return (
    <LoginShell
      supabaseConfigured={supabaseConfigured}
      title="Human Sign In"
      subtitle="Access your calendar, tasks, reminders, and AI planner"
    >
      <HumanAuthForms
        supabaseConfigured={supabaseConfigured}
        nextPath={params.next}
        initialError={initialError}
        initialMode={params.mode === "signup" ? "signup" : "signin"}
      />
    </LoginShell>
  );
}

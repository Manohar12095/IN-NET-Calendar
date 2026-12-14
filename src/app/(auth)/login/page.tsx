import { isSupabaseConfigured } from "@/lib/env";
import { LoginShell } from "@/components/auth/LoginShell";
import { HumanAuthForms } from "@/components/auth/HumanAuthForms";

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

const ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed: "Google or email sign-in could not be completed. Try again.",
  verification_failed: "Email verification link is invalid or expired.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const supabaseConfigured = isSupabaseConfigured();
  const initialError = params.error
    ? ERROR_MESSAGES[params.error] ?? "Authentication failed. Try again."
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
      />
    </LoginShell>
  );
}

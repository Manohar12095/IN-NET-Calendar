import { redirect } from "next/navigation";
import { getAuthenticatedUserContext } from "@/lib/server/user-context";
import { ThemeSyncProvider } from "@/components/providers/ThemeSyncProvider";
import { ProfileCaptureForm } from "@/components/onboarding/ProfileCaptureForm";

export default async function OnboardingPage() {
  const ctx = await getAuthenticatedUserContext();
  if (!ctx) {
    redirect("/login");
  }

  if (ctx.profile.onboarded_at) {
    redirect("/dashboard");
  }

  return (
    <>
      <ThemeSyncProvider
        theme={ctx.settings.theme}
        reducedMotion={ctx.settings.reduced_motion}
      />
      <ProfileCaptureForm
        defaultName={ctx.profile.name ?? ""}
        defaultTimezone={ctx.profile.timezone}
      />
    </>
  );
}

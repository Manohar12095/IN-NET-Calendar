import { redirect } from "next/navigation";
import { getAuthenticatedUserContext } from "@/lib/server/user-context";
import { getUserPersonalizationBundle } from "@/lib/global-calendar/personalization";
import { AppShell } from "@/components/layout/AppShell";
import type { ActiveThemePayload } from "@/components/providers/ThemeSyncProvider";

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getAuthenticatedUserContext();
  if (!ctx) {
    redirect("/login");
  }

  if (!ctx.profile.onboarded_at) {
    redirect("/onboarding");
  }

  let activeTheme: ActiveThemePayload | null = null;
  let activeThemeRuleName: string | null = null;
  try {
    const bundle = await getUserPersonalizationBundle(ctx.user.id);
    if (bundle.activeTheme) {
      activeTheme = {
        slug: bundle.activeTheme.slug,
        name: bundle.activeTheme.name,
        mode: bundle.activeTheme.mode,
        tokens:
          bundle.activeTheme.tokens &&
          typeof bundle.activeTheme.tokens === "object" &&
          !Array.isArray(bundle.activeTheme.tokens)
            ? (bundle.activeTheme.tokens as Record<string, unknown>)
            : {},
      };
    }
    activeThemeRuleName = bundle.activeThemeRuleName ?? null;
  } catch {
    // Personalization degrades gracefully if optional tables aren't initialized
  }

  return (
    <AppShell
      profile={ctx.profile}
      settings={ctx.settings}
      userEmail={ctx.user.email ?? ""}
      activeTheme={activeTheme}
      activeThemeRuleName={activeThemeRuleName}
    >
      {children}
    </AppShell>
  );
}

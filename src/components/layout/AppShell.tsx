"use client";

import type { CSSProperties } from "react";
import { AiChatDrawer } from "@/components/ai/AiChatDrawer";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { CommandOmnibox } from "@/components/omnibox/CommandOmnibox";
import { OnboardingTour } from "@/components/onboarding/OnboardingTour";
import { LanguageProvider } from "@/components/providers/LanguageProvider";
import {
  ThemeSyncProvider,
  type ActiveThemePayload,
} from "@/components/providers/ThemeSyncProvider";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import type { ProfileRow, SettingsRow } from "@/types/database";

interface AppShellProps {
  profile: ProfileRow;
  settings: SettingsRow;
  userEmail: string;
  activeTheme?: ActiveThemePayload | null;
  activeThemeRuleName?: string | null;
  children: React.ReactNode;
}

export function AppShell({
  profile,
  settings,
  userEmail,
  activeTheme = null,
  activeThemeRuleName = null,
  children,
}: AppShellProps) {
  const accentHex = settings.accent_color || "#6366f1";
  const useCustomAccent =
    (!activeTheme || activeTheme.slug === "innet-indigo") &&
    accentHex.toLowerCase() !== "#6366f1";
  const customStyle: CSSProperties = {
    "--accent-hex": accentHex,
  } as CSSProperties;
  const userLocale = (profile as ProfileRow & { language?: string | null }).language ?? "en";

  return (
    <LanguageProvider initialLocale={userLocale}>
      <div
        data-density={settings.density ?? "comfortable"}
        data-accent-active={useCustomAccent ? "true" : "false"}
        data-festival-rule={activeThemeRuleName ?? undefined}
        style={customStyle}
        className="flex min-h-screen bg-background text-foreground"
      >
        <ThemeSyncProvider
          theme={settings.theme}
          reducedMotion={settings.reduced_motion}
          activeTheme={activeTheme}
        />
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar profile={profile} settings={settings} userEmail={userEmail} />
          <main className="flex-1 p-4 sm:p-6">
            <div className="mx-auto max-w-6xl">
              <ErrorBoundary>{children}</ErrorBoundary>
            </div>
          </main>
        </div>
        <CommandOmnibox timezone={profile.timezone} />
        <AiChatDrawer />
        <OnboardingTour />
      </div>
    </LanguageProvider>
  );
}

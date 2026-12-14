"use client";

import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { ThemeSyncProvider } from "@/components/providers/ThemeSyncProvider";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import type { ProfileRow, SettingsRow } from "@/types/database";

interface AppShellProps {
  profile: ProfileRow;
  settings: SettingsRow;
  userEmail: string;
  children: React.ReactNode;
}

export function AppShell({
  profile,
  settings,
  userEmail,
  children,
}: AppShellProps) {
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <ThemeSyncProvider
        theme={settings.theme}
        reducedMotion={settings.reduced_motion}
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
    </div>
  );
}

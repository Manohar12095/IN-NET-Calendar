"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Command,
  Globe,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Sparkles,
  Sun,
  User as UserIcon,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { applyThemeClasses } from "@/components/providers/ThemeSyncProvider";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { useUiStore } from "@/stores/ui-store";
import type { ProfileRow, SettingsRow, ThemeSetting } from "@/types/database";
import { Button } from "@/components/ui/button";

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/today": "Today",
  "/tasks": "Tasks",
  "/calendar": "Calendar",
  "/search": "Search",
  "/analytics": "Analytics",
  "/trash": "Trash",
  "/settings": "Settings",
};

const THEME_CYCLE: ThemeSetting[] = ["light", "dark", "system"];

interface TopBarProps {
  profile: ProfileRow;
  settings: SettingsRow;
  userEmail: string;
}

export function TopBar({ profile, settings, userEmail }: TopBarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { setMobileSidebarOpen, setOmniboxOpen, openAiDrawerWithPrompt } =
    useUiStore();
  const [theme, setTheme] = useState<ThemeSetting>(settings.theme);
  const [themeSaving, setThemeSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const pageTitle =
    Object.entries(ROUTE_TITLES).find(
      ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )?.[1] ?? "IN NET Calendar";

  async function handleCycleTheme(): Promise<void> {
    if (themeSaving) return;
    const currentIndex = THEME_CYCLE.indexOf(theme);
    const nextTheme = THEME_CYCLE[(currentIndex + 1) % THEME_CYCLE.length] ?? "system";

    setTheme(nextTheme);
    applyThemeClasses(nextTheme, settings.reduced_motion);
    setThemeSaving(true);

    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: nextTheme }),
      });

      if (!response.ok) {
        setTheme(settings.theme);
        applyThemeClasses(settings.theme, settings.reduced_motion);
        return;
      }

      router.refresh();
    } finally {
      setThemeSaving(false);
    }
  }

  async function handleSignOut(): Promise<void> {
    setSigningOut(true);
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const ThemeIcon =
    theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card/80 px-4 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Open navigation menu"
          onClick={() => setMobileSidebarOpen(true)}
          className="inline-flex rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <h1 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
          {pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOmniboxOpen(true)}
          aria-label="Open command omnibox"
          className="hidden gap-2 text-xs text-muted-foreground md:inline-flex"
        >
          <Command className="h-3.5 w-3.5" />
          <span>Quick Add / Search</span>
          <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">
            Ctrl+K
          </kbd>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => openAiDrawerWithPrompt()}
          aria-label="Open AI assistant"
          className="gap-1.5 text-xs"
        >
          <Sparkles className="h-3.5 w-3.5 text-accent" />
          <span className="hidden sm:inline">Ask AI</span>
        </Button>

        <NotificationCenter timezone={profile.timezone} />

        <div
          title={`Display timezone: ${profile.timezone}`}
          className="hidden items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground lg:flex"
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{profile.timezone}</span>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCycleTheme}
          disabled={themeSaving}
          aria-label={`Theme: ${theme}. Click to switch`}
          title={`Theme: ${theme}`}
          className="gap-1.5 capitalize"
        >
          <ThemeIcon className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{theme}</span>
        </Button>

        <Link
          href="/settings"
          title={userEmail}
          className="hidden items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted md:flex"
        >
          <UserIcon className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="max-w-32 truncate">
            {profile.name ?? userEmail}
          </span>
        </Link>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleSignOut}
          disabled={signingOut}
          aria-label="Sign out"
          title="Sign out"
          className="text-muted-foreground hover:text-foreground"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Sign out</span>
        </Button>
      </div>
    </header>
  );
}

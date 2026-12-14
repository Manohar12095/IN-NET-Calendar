"use client";

import { useEffect } from "react";
import type { ThemeSetting } from "@/types/database";

interface ThemeSyncProviderProps {
  theme: ThemeSetting;
  reducedMotion: boolean;
}

export function applyThemeClasses(
  theme: ThemeSetting,
  reducedMotion: boolean
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;

  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const useDark = theme === "dark" || (theme === "system" && prefersDark);

  root.classList.toggle("dark", useDark);
  root.classList.toggle("reduce-motion", reducedMotion);
}

export function ThemeSyncProvider({
  theme,
  reducedMotion,
}: ThemeSyncProviderProps) {
  useEffect(() => {
    applyThemeClasses(theme, reducedMotion);

    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (): void => applyThemeClasses("system", reducedMotion);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [theme, reducedMotion]);

  return null;
}

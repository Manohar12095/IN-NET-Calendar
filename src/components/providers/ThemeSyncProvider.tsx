"use client";

import { useEffect } from "react";
import type { ThemeSetting } from "@/types/database";

export interface ActiveThemePayload {
  slug: string;
  name: string;
  mode: string;
  tokens: Record<string, unknown>;
}

interface ThemeSyncProviderProps {
  theme: ThemeSetting;
  reducedMotion: boolean;
  activeTheme?: ActiveThemePayload | null;
}

const MANAGED_CSS_VARS = [
  "--primary",
  "--ring",
  "--primary-foreground",
  "--secondary",
  "--secondary-foreground",
  "--accent",
  "--accent-foreground",
  "--muted",
  "--muted-foreground",
  "--background",
  "--card",
  "--popover",
  "--foreground",
  "--card-foreground",
  "--popover-foreground",
  "--border",
  "--input",
  "--radius",
] as const;

function cleanCssToken(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 64) return null;
  if (!/^[#a-zA-Z0-9(),.%\s-]+$/.test(trimmed)) return null;
  return trimmed;
}

function isLightHexColor(value: string): boolean | null {
  const match = value.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) return null;
  let hex = match[1]!;
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  }
  const channels = [0, 2, 4].map((idx) => {
    const srgb = parseInt(hex.slice(idx, idx + 2), 16) / 255;
    return srgb <= 0.04045
      ? srgb / 12.92
      : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  const luminance =
    0.2126 * (channels[0] ?? 0) +
    0.7152 * (channels[1] ?? 0) +
    0.0722 * (channels[2] ?? 0);
  return luminance > 0.179;
}

export function applyActiveThemeTokens(
  activeTheme: ActiveThemePayload | null | undefined,
  useDark: boolean
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;

  for (const prop of MANAGED_CSS_VARS) {
    root.style.removeProperty(prop);
  }

  if (!activeTheme || activeTheme.slug === "innet-indigo") {
    root.removeAttribute("data-active-theme");
    return;
  }

  root.setAttribute("data-active-theme", activeTheme.slug);
  const t = activeTheme.tokens ?? {};
  const primary = cleanCssToken(useDark ? t.darkPrimary ?? t.primary : t.primary);
  const background = cleanCssToken(
    useDark ? t.darkBackground ?? t.background : t.background
  );
  const surface = cleanCssToken(useDark ? t.darkSurface ?? t.surface : t.surface);
  const secondary = cleanCssToken(t.secondary);
  const accent = cleanCssToken(t.accent);
  const text = cleanCssToken(useDark ? t.darkText ?? t.text : t.text);
  const border = cleanCssToken(useDark ? t.darkBorder ?? t.border : t.border);
  const radius = cleanCssToken(t.radius);

  if (primary) {
    root.style.setProperty("--primary", primary);
    root.style.setProperty("--ring", primary);
    const lightPrimary = isLightHexColor(primary);
    root.style.setProperty(
      "--primary-foreground",
      lightPrimary === true
        ? "#09090b"
        : lightPrimary === false
          ? "#ffffff"
          : useDark
            ? "#09090b"
            : "#ffffff"
    );
  }
  if (secondary) {
    root.style.setProperty("--secondary", secondary);
    root.style.setProperty("--muted", secondary);
    if (text) root.style.setProperty("--secondary-foreground", text);
  }
  if (accent) {
    root.style.setProperty("--accent", accent);
    if (text) root.style.setProperty("--accent-foreground", text);
  }
  if (background) root.style.setProperty("--background", background);
  if (surface) {
    root.style.setProperty("--card", surface);
    root.style.setProperty("--popover", surface);
  }
  if (text) {
    root.style.setProperty("--foreground", text);
    root.style.setProperty("--card-foreground", text);
    root.style.setProperty("--popover-foreground", text);
    const mutedBase = background ?? surface;
    if (mutedBase) {
      root.style.setProperty(
        "--muted-foreground",
        `color-mix(in srgb, ${text} 68%, ${mutedBase})`
      );
    }
  }
  if (border) {
    root.style.setProperty("--border", border);
    root.style.setProperty("--input", border);
  }
  if (radius) root.style.setProperty("--radius", radius);
}

export function applyThemeClasses(
  theme: ThemeSetting,
  reducedMotion: boolean,
  activeTheme?: ActiveThemePayload | null
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;

  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  let useDark = theme === "dark" || (theme === "system" && prefersDark);
  if (activeTheme && activeTheme.slug !== "innet-indigo") {
    if (activeTheme.mode === "dark") useDark = true;
    else if (activeTheme.mode === "light") useDark = false;
  }

  root.classList.toggle("dark", useDark);
  root.classList.toggle("reduce-motion", reducedMotion);
  applyActiveThemeTokens(activeTheme, useDark);
}

export function ThemeSyncProvider({
  theme,
  reducedMotion,
  activeTheme,
}: ThemeSyncProviderProps) {
  useEffect(() => {
    applyThemeClasses(theme, reducedMotion, activeTheme);

    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (): void =>
      applyThemeClasses("system", reducedMotion, activeTheme);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [theme, reducedMotion, activeTheme]);

  return null;
}

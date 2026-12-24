"use client";

import { Cookie } from "lucide-react";
import { openCookiePreferences } from "@/lib/privacy/consent";

export function CookiePreferencesButton({
  className,
  showIcon = false,
  label = "Cookie settings",
}: {
  className?: string;
  showIcon?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={openCookiePreferences}
      className={
        className ??
        "inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
      }
    >
      {showIcon ? <Cookie className="h-3.5 w-3.5" /> : null}
      {label}
    </button>
  );
}

"use client";

import { useState } from "react";
import { AlertTriangle, Flame, HelpCircle, Lock } from "lucide-react";
import type { UrgencyColorsConfig, UrgencyLevel } from "@/types/database";
import { cn } from "@/lib/utils";

const DEFAULT_STYLES: Record<
  UrgencyLevel,
  { label: string; badgeClass: string }
> = {
  emergency: {
    label: "Emergency",
    badgeClass:
      "border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-300",
  },
  high: {
    label: "High",
    badgeClass:
      "border-orange-500/40 bg-orange-500/15 text-orange-700 dark:text-orange-300",
  },
  medium: {
    label: "Medium",
    badgeClass:
      "border-indigo-500/40 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
  },
  low: {
    label: "Low",
    badgeClass:
      "border-zinc-400/40 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300",
  },
};

interface UrgencyBadgeProps {
  urgency: UrgencyLevel;
  reason?: string;
  isManual?: boolean;
  customColors?: Partial<UrgencyColorsConfig>;
}

export function UrgencyBadge({
  urgency,
  reason,
  isManual = false,
  customColors,
}: UrgencyBadgeProps) {
  const [showTooltip, setShowTooltip] = useState(false);
  const style = DEFAULT_STYLES[urgency];
  const customColor = customColors?.[urgency];

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => reason && setShowTooltip((v) => !v)}
        onBlur={() => setShowTooltip(false)}
        aria-label={`Urgency: ${style.label}${reason ? `. ${reason}` : ""}`}
        style={
          customColor
            ? {
                borderColor: `${customColor}55`,
                backgroundColor: `${customColor}1f`,
                color: customColor,
              }
            : undefined
        }
        className={cn(
          "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold transition-opacity",
          !customColor && style.badgeClass,
          reason && "cursor-pointer hover:opacity-85"
        )}
      >
        {urgency === "emergency" ? (
          <Flame className="h-3 w-3" />
        ) : urgency === "high" ? (
          <AlertTriangle className="h-3 w-3" />
        ) : null}
        <span>{style.label}</span>
        {isManual ? (
          <Lock className="h-2.5 w-2.5 opacity-75" aria-hidden="true" />
        ) : reason ? (
          <HelpCircle className="h-2.5 w-2.5 opacity-75" aria-hidden="true" />
        ) : null}
      </button>

      {showTooltip && reason ? (
        <div
          role="tooltip"
          className="absolute right-0 bottom-full z-40 mb-1.5 w-56 rounded-lg border border-border bg-popover p-2.5 text-left text-xs text-popover-foreground shadow-lg"
        >
          <p className="font-semibold">
            Why {style.label}?
          </p>
          <p className="mt-0.5 text-muted-foreground">{reason}</p>
        </div>
      ) : null}
    </div>
  );
}

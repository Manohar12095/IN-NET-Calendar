"use client";

import type { UrgencyLevel } from "@/types/database";
import { cn } from "@/lib/utils";

const LEVELS: Array<{ value: UrgencyLevel; label: string; activeClass: string }> = [
  {
    value: "emergency",
    label: "Emergency",
    activeClass: "border-red-500 bg-red-500/15 text-red-700 dark:text-red-300",
  },
  {
    value: "high",
    label: "High",
    activeClass:
      "border-orange-500 bg-orange-500/15 text-orange-700 dark:text-orange-300",
  },
  {
    value: "medium",
    label: "Medium",
    activeClass:
      "border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
  },
  {
    value: "low",
    label: "Low",
    activeClass:
      "border-zinc-500 bg-zinc-500/15 text-zinc-700 dark:text-zinc-300",
  },
];

interface UrgencySelectorProps {
  value: UrgencyLevel;
  isManual: boolean;
  onChange: (urgency: UrgencyLevel, isManual: boolean) => void;
}

export function UrgencySelector({
  value,
  isManual,
  onChange,
}: UrgencySelectorProps) {
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-4 gap-1.5">
        {LEVELS.map((lvl) => {
          const selected = value === lvl.value;
          return (
            <button
              key={lvl.value}
              type="button"
              onClick={() => onChange(lvl.value, true)}
              className={cn(
                "rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                selected
                  ? lvl.activeClass
                  : "border-border bg-background text-muted-foreground hover:bg-muted"
              )}
            >
              {lvl.label}
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span>
          {isManual
            ? "Manual override locked (dynamic escalation paused)"
            : "Dynamic urgency active (auto-escalates by deadline)"}
        </span>
        {isManual ? (
          <button
            type="button"
            onClick={() => onChange(value, false)}
            className="font-medium text-primary hover:underline cursor-pointer"
          >
            Auto
          </button>
        ) : null}
      </div>
    </div>
  );
}

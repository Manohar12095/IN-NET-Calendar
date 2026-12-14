"use client";

import { memo, useMemo, useState } from "react";
import { addMonths, format, isSameMonth, subMonths } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  getCalendarDayKey,
  getDateKeyInTimezone,
  getMiniCalendarDays,
  parseMonthAnchorInTimezone,
} from "@/lib/date/timezone";
import type { WeekStartSetting } from "@/types/database";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface MiniCalendarProps {
  timezone: string;
  weekStart: WeekStartSetting;
  initialNowIso: string;
}

const WEEKDAY_LABELS: Record<WeekStartSetting, string[]> = {
  monday: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
  sunday: ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"],
  saturday: ["Sa", "Su", "Mo", "Tu", "We", "Th", "Fr"],
};

export const MiniCalendar = memo(function MiniCalendar({
  timezone,
  weekStart,
  initialNowIso,
}: MiniCalendarProps) {
  const todayKey = useMemo(
    () => getDateKeyInTimezone(new Date(initialNowIso), timezone),
    [initialNowIso, timezone]
  );

  const [displayMonth, setDisplayMonth] = useState<Date>(() =>
    parseMonthAnchorInTimezone(initialNowIso, timezone)
  );

  const days = useMemo(
    () => getMiniCalendarDays(displayMonth, weekStart),
    [displayMonth, weekStart]
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-foreground">
          {format(displayMonth, "MMMM yyyy")}
        </span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            aria-label="Previous month"
            onClick={() => setDisplayMonth((m) => subMonths(m, 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() =>
              setDisplayMonth(parseMonthAnchorInTimezone(initialNowIso, timezone))
            }
          >
            Today
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            aria-label="Next month"
            onClick={() => setDisplayMonth((m) => addMonths(m, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">
        {WEEKDAY_LABELS[weekStart].map((label) => (
          <div key={label} className="py-1">
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs tabular-nums">
        {days.map((day) => {
          const dayKey = getCalendarDayKey(day);
          const inMonth = isSameMonth(day, displayMonth);
          const isToday = dayKey === todayKey;

          return (
            <div
              key={dayKey}
              aria-current={isToday ? "date" : undefined}
              className={cn(
                "flex h-8 items-center justify-center rounded-md transition-colors",
                !inMonth && "text-muted-foreground/45",
                inMonth && !isToday && "text-foreground hover:bg-muted",
                isToday &&
                  "bg-primary font-semibold text-primary-foreground shadow-xs"
              )}
            >
              {format(day, "d")}
            </div>
          );
        })}
      </div>
    </div>
  );
});

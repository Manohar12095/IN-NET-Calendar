"use client";

import { memo, useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { formatClockInTimezone } from "@/lib/date/timezone";
import type { TimeFormatSetting } from "@/types/database";

interface LiveClockProps {
  timezone: string;
  timeFormat: TimeFormatSetting;
  initialNowIso: string;
}

export const LiveClock = memo(function LiveClock({
  timezone,
  timeFormat,
  initialNowIso,
}: LiveClockProps) {
  const [now, setNow] = useState<Date>(() => new Date(initialNowIso));

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const formattedTime = formatClockInTimezone(now, timezone, timeFormat);

  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/50 px-4 py-3">
      <Clock className="h-5 w-5 text-primary" />
      <div>
        <p className="font-mono text-xl font-semibold tabular-nums text-foreground">
          {formattedTime}
        </p>
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
          {timeFormat} clock
        </p>
      </div>
    </div>
  );
});

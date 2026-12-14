"use client";

import { formatInTimeZone } from "date-fns-tz";
import { AlertTriangle, Repeat } from "lucide-react";
import type { ExpandedEventOccurrence } from "@/lib/planning-operations";
import type { TimeFormatSetting } from "@/types/database";
import { cn } from "@/lib/utils";

interface EventChipProps {
  event: ExpandedEventOccurrence;
  timezone: string;
  timeFormat: TimeFormatSetting;
  categoryColor?: string;
  onClick: (event: ExpandedEventOccurrence) => void;
}

export function EventChip({
  event,
  timezone,
  timeFormat,
  categoryColor,
  onClick,
}: EventChipProps) {
  const color = event.color ?? categoryColor ?? "#6366f1";
  const timeLabel = event.all_day
    ? "All day"
    : formatInTimeZone(
        new Date(event.start_at),
        timezone,
        timeFormat === "12h" ? "h:mma" : "HH:mm"
      );

  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/event-id", event.event_id);
        e.dataTransfer.setData("text/event-start", event.start_at);
        if (event.end_at) {
          e.dataTransfer.setData("text/event-end", event.end_at);
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClick(event);
      }}
      style={{
        borderLeftColor: color,
        backgroundColor: `${color}18`,
      }}
      className={cn(
        "flex w-full items-center gap-1 truncate rounded-md border border-border/60 border-l-[3px] px-1.5 py-0.5 text-left text-[11px] font-medium text-foreground transition hover:brightness-95 cursor-pointer",
        event.has_conflict && "ring-1 ring-amber-500/70"
      )}
    >
      <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
        {timeLabel}
      </span>
      <span className="truncate">{event.title}</span>
      {event.is_recurring ? (
        <Repeat className="ml-auto h-2.5 w-2.5 shrink-0 opacity-70" />
      ) : null}
      {event.has_conflict ? (
        <AlertTriangle
          className="h-2.5 w-2.5 shrink-0 text-amber-500"
          aria-label="Scheduling conflict"
        />
      ) : null}
    </button>
  );
}

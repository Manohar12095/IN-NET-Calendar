"use client";

import type { PersonalizedGlobalOccurrence } from "@/lib/global-calendar/personalization";
import type { EnrichedTask, ExpandedEventOccurrence } from "@/lib/planning-operations";
import type { CategoryRow, TimeFormatSetting } from "@/types/database";
import { EventChip } from "@/components/calendar/EventChip";
import { cn } from "@/lib/utils";

interface CalendarCellProps {
  dateKey: string;
  dayNumber: string;
  inCurrentMonth: boolean;
  isToday: boolean;
  events: ExpandedEventOccurrence[];
  globalEvents?: PersonalizedGlobalOccurrence[];
  tasks: EnrichedTask[];
  timezone: string;
  timeFormat: TimeFormatSetting;
  categoryMap: Map<string, CategoryRow>;
  onSelectDate: (dateKey: string) => void;
  onSelectEvent: (event: ExpandedEventOccurrence) => void;
  onSelectGlobalEvent?: (ev: PersonalizedGlobalOccurrence) => void;
  onDropEventOnDate: (
    eventId: string,
    origStartIso: string,
    origEndIso: string | null,
    targetDateKey: string
  ) => void;
}

export function CalendarCell({
  dateKey,
  dayNumber,
  inCurrentMonth,
  isToday,
  events,
  globalEvents = [],
  tasks,
  timezone,
  timeFormat,
  categoryMap,
  onSelectDate,
  onSelectEvent,
  onSelectGlobalEvent,
  onDropEventOnDate,
}: CalendarCellProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelectDate(dateKey)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelectDate(dateKey);
        }
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const eventId = e.dataTransfer.getData("text/event-id");
        const origStart = e.dataTransfer.getData("text/event-start");
        const origEnd = e.dataTransfer.getData("text/event-end") || null;
        if (eventId && origStart) {
          onDropEventOnDate(eventId, origStart, origEnd, dateKey);
        }
      }}
      className={cn(
        "min-h-28 border-r border-b border-border p-1.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring cursor-pointer",
        !inCurrentMonth && "bg-muted/20 text-muted-foreground"
      )}
    >
      <div className="mb-1 flex items-center justify-between">
        <span
          className={cn(
            "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium tabular-nums",
            isToday
              ? "bg-primary font-semibold text-primary-foreground"
              : inCurrentMonth
                ? "text-foreground"
                : "text-muted-foreground/60"
          )}
        >
          {dayNumber}
        </span>
        {tasks.length > 0 ? (
          <span className="rounded bg-muted px-1 text-[10px] text-muted-foreground">
            {tasks.length}t
          </span>
        ) : null}
      </div>

      <div className="space-y-1">
        {globalEvents.slice(0, 2).map((ge) => (
          <button
            key={ge.instanceId}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectGlobalEvent?.(ge);
            }}
            className={cn(
              "w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium border",
              ge.scopeKind === "global_holiday"
                ? "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                : ge.scopeKind === "regional_festival"
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                  : "border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300"
            )}
            title={`${ge.canonicalName} (${ge.sourceLocationLabel})`}
          >
            {ge.canonicalName}
          </button>
        ))}
        {events.slice(0, 3).map((ev) => (
          <EventChip
            key={ev.occurrence_id}
            event={ev}
            timezone={timezone}
            timeFormat={timeFormat}
            categoryColor={
              ev.category_id ? categoryMap.get(ev.category_id)?.color : undefined
            }
            onClick={onSelectEvent}
          />
        ))}
        {events.length > 3 ? (
          <p className="px-1 text-[10px] font-medium text-muted-foreground">
            +{events.length - 3} more
          </p>
        ) : null}
      </div>
    </div>
  );
}

"use client";

import { formatInTimeZone } from "date-fns-tz";
import {
  Calendar,
  Check,
  Clock,
  Pencil,
  Repeat,
  Star,
  Trash2,
} from "lucide-react";
import type { EnrichedTask } from "@/lib/planning-operations";
import type {
  CategoryRow,
  TimeFormatSetting,
  UrgencyColorsConfig,
} from "@/types/database";
import { UrgencyBadge } from "@/components/tasks/UrgencyBadge";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface TaskRowProps {
  task: EnrichedTask;
  timezone: string;
  timeFormat: TimeFormatSetting;
  category?: CategoryRow;
  urgencyColors?: Partial<UrgencyColorsConfig>;
  compact?: boolean;
  onToggleComplete: (task: EnrichedTask) => void;
  onEdit: (task: EnrichedTask) => void;
  onDelete: (task: EnrichedTask) => void;
}

export function TaskRow({
  task,
  timezone,
  timeFormat,
  category,
  urgencyColors,
  compact = false,
  onToggleComplete,
  onEdit,
  onDelete,
}: TaskRowProps) {
  const isCompleted = task.status === "completed";
  const isOverdue =
    !isCompleted &&
    task.due_at !== null &&
    new Date(task.due_at).getTime() < Date.now();

  const dueDisplay = task.due_at
    ? formatInTimeZone(
        new Date(task.due_at),
        timezone,
        task.due_time_set
          ? timeFormat === "12h"
            ? "MMM d, h:mm a"
            : "MMM d, HH:mm"
          : "MMM d"
      )
    : null;

  return (
    <div
      className={cn(
        "group flex items-start justify-between gap-3 rounded-xl border border-border bg-card transition-colors hover:border-primary/40",
        compact ? "px-3 py-2" : "px-4 py-3",
        isCompleted && "opacity-65"
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={isCompleted}
          aria-label={
            isCompleted
              ? `Mark "${task.title}" incomplete`
              : `Mark "${task.title}" complete`
          }
          onClick={() => onToggleComplete(task)}
          className={cn(
            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer",
            isCompleted
              ? "border-primary bg-primary text-primary-foreground"
              : "border-input bg-background hover:border-primary"
          )}
        >
          {isCompleted ? <Check className="h-3.5 w-3.5" /> : null}
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "text-sm font-medium text-foreground",
                isCompleted && "line-through text-muted-foreground"
              )}
            >
              {task.title}
            </span>

            {task.importance ? (
              <Star
                className="h-3.5 w-3.5 fill-amber-400 text-amber-500"
                aria-label="Important"
              />
            ) : null}

            {task.carried_count > 0 ? (
              <Badge variant="muted" className="text-[10px]">
                carried {task.carried_count}×
              </Badge>
            ) : null}

            {task.rrule ? (
              <Repeat
                className="h-3.5 w-3.5 text-muted-foreground"
                aria-label="Recurring task"
              />
            ) : null}
          </div>

          {task.description && !compact ? (
            <p className="line-clamp-2 text-xs text-muted-foreground">
              {task.description}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
            {dueDisplay ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1",
                  isOverdue && "font-medium text-destructive"
                )}
              >
                <Calendar className="h-3 w-3" />
                {dueDisplay}
              </span>
            ) : null}

            {task.estimated_minutes ? (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {task.estimated_minutes}m
              </span>
            ) : null}

            {category ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: category.color }}
                />
                {category.name}
              </span>
            ) : null}

            {task.tags.map((tag) => (
              <span key={tag} className="text-[11px] text-muted-foreground">
                #{tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <UrgencyBadge
          urgency={task.effective_urgency}
          reason={task.urgency_reason}
          isManual={task.urgency_is_manual}
          customColors={urgencyColors}
        />

        <button
          type="button"
          aria-label={`Edit "${task.title}"`}
          onClick={() => onEdit(task)}
          className="rounded-md p-1.5 text-muted-foreground opacity-75 transition hover:bg-muted hover:text-foreground group-hover:opacity-100 cursor-pointer"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          aria-label={`Delete "${task.title}"`}
          onClick={() => onDelete(task)}
          className="rounded-md p-1.5 text-muted-foreground opacity-75 transition hover:bg-destructive/15 hover:text-destructive group-hover:opacity-100 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

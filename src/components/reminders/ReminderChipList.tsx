"use client";

import { useState } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { Bell, Clock, Plus, X } from "lucide-react";
import {
  useCreateReminderMutation,
  useDeleteReminderMutation,
  useRemindersQuery,
  useUpdateReminderMutation,
} from "@/hooks/use-planning-queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const OFFSET_PRESETS = [
  { label: "At time", minutes: 0 },
  { label: "15m before", minutes: 15 },
  { label: "1h before", minutes: 60 },
  { label: "1 day before", minutes: 1440 },
];

interface ReminderChipListProps {
  taskId?: string;
  eventId?: string;
  referenceTimeIso: string | null;
  timezone: string;
}

export function ReminderChipList({
  taskId,
  eventId,
  referenceTimeIso,
  timezone,
}: ReminderChipListProps) {
  const remindersQuery = useRemindersQuery(
    taskId ? { task_id: taskId } : eventId ? { event_id: eventId } : undefined
  );
  const createReminder = useCreateReminderMutation();
  const updateReminder = useUpdateReminderMutation();
  const deleteReminder = useDeleteReminderMutation();

  const [channel, setChannel] = useState<"push" | "email" | "in_app">("push");
  const [customMinutes, setCustomMinutes] = useState("");
  const [exactDatetime, setExactDatetime] = useState("");

  const reminders = remindersQuery.data ?? [];

  async function addPreset(offsetMinutes: number): Promise<void> {
    const baseMs = referenceTimeIso
      ? new Date(referenceTimeIso).getTime()
      : Date.now() + 60 * 60_000;
    const remindAtIso = new Date(
      Math.max(Date.now() + 60_000, baseMs - offsetMinutes * 60_000)
    ).toISOString();

    await createReminder.mutateAsync({
      task_id: taskId ?? null,
      event_id: eventId ?? null,
      remind_at: remindAtIso,
      offset_minutes: offsetMinutes,
      channel,
    });
  }

  async function addCustom(): Promise<void> {
    if (exactDatetime) {
      await createReminder.mutateAsync({
        task_id: taskId ?? null,
        event_id: eventId ?? null,
        remind_at: new Date(exactDatetime).toISOString(),
        channel,
      });
      setExactDatetime("");
      return;
    }

    const mins = Number.parseInt(customMinutes, 10);
    if (!Number.isNaN(mins) && mins >= 0) {
      await addPreset(mins);
      setCustomMinutes("");
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <Label className="flex items-center gap-1.5">
          <Bell className="h-3.5 w-3.5 text-primary" />
          Reminders
        </Label>
        <select
          aria-label="Reminder channel"
          value={channel}
          onChange={(e) =>
            setChannel(e.target.value as "push" | "email" | "in_app")
          }
          className="rounded-md border border-input bg-background px-2 py-1 text-xs"
        >
          <option value="push">Web Push</option>
          <option value="email">Email</option>
          <option value="in_app">In-app</option>
        </select>
      </div>

      {reminders.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {reminders.map((rem) => (
            <div
              key={rem.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-2.5 py-1 text-[11px]"
            >
              <Clock className="h-3 w-3 text-primary" />
              <span>
                {formatInTimeZone(
                  new Date(rem.remind_at),
                  timezone,
                  "MMM d, HH:mm"
                )}
              </span>
              <span className="text-muted-foreground">({rem.channel})</span>
              <button
                type="button"
                title="Snooze 15m"
                onClick={() =>
                  void updateReminder.mutateAsync({
                    id: rem.id,
                    data: { snooze_minutes: 15 } as never,
                  })
                }
                className="rounded px-1 text-[10px] font-medium text-primary hover:bg-primary/10 cursor-pointer"
              >
                +15m
              </button>
              <button
                type="button"
                aria-label="Remove reminder"
                onClick={() => void deleteReminder.mutateAsync(rem.id)}
                className="rounded text-muted-foreground hover:text-destructive cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          No active reminders. Add a preset or custom time below.
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {OFFSET_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => void addPreset(preset.minutes)}
            className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium hover:bg-accent cursor-pointer"
          >
            <Plus className="h-3 w-3" />
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <Input
          type="number"
          min={0}
          placeholder="Custom mins before"
          value={customMinutes}
          onChange={(e) => setCustomMinutes(e.target.value)}
        />
        <Input
          type="datetime-local"
          aria-label="Exact reminder time"
          value={exactDatetime}
          onChange={(e) => setExactDatetime(e.target.value)}
        />
        <Button type="button" variant="outline" size="sm" onClick={() => void addCustom()}>
          Add
        </Button>
      </div>
    </div>
  );
}

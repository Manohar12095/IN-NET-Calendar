"use client";

import { formatInTimeZone } from "date-fns-tz";
import { RotateCcw, Trash2 } from "lucide-react";
import {
  useRestoreEventMutation,
  useRestoreReminderMutation,
  useRestoreTaskMutation,
  useTrashQuery,
} from "@/hooks/use-planning-queries";
import { ListSkeleton } from "@/components/shared/LoadingSkeletons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function TrashWorkspace({ timezone }: { timezone: string }) {
  const trashQuery = useTrashQuery();
  const restoreTask = useRestoreTaskMutation();
  const restoreEvent = useRestoreEventMutation();
  const restoreReminder = useRestoreReminderMutation();

  const tasks = trashQuery.data?.tasks ?? [];
  const events = trashQuery.data?.events ?? [];
  const reminders = trashQuery.data?.reminders ?? [];
  const isEmpty =
    tasks.length === 0 && events.length === 0 && reminders.length === 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-foreground">
          30-Day Trash
        </h2>
        <p className="text-xs text-muted-foreground">
          Nothing hard-deletes. Soft-deleted tasks, events, and reminders can be
          restored within 30 days.
        </p>
      </div>

      {trashQuery.isLoading ? (
        <ListSkeleton rows={4} />
      ) : isEmpty ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <Trash2 className="mb-2.5 h-8 w-8 text-muted-foreground/70" />
          <p className="text-sm font-medium">Trash is empty</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Deleted tasks, events, and reminders appear here for 30 days.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {tasks.length > 0 ? (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Tasks ({tasks.length})</h3>
              {tasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium">{t.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Deleted{" "}
                      {t.deleted_at
                        ? formatInTimeZone(
                            new Date(t.deleted_at),
                            timezone,
                            "MMM d, HH:mm"
                          )
                        : ""}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void restoreTask.mutateAsync(t.id)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore
                  </Button>
                </div>
              ))}
            </section>
          ) : null}

          {events.length > 0 ? (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Events ({events.length})</h3>
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium">{ev.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Deleted{" "}
                      {ev.deleted_at
                        ? formatInTimeZone(
                            new Date(ev.deleted_at),
                            timezone,
                            "MMM d, HH:mm"
                          )
                        : ""}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void restoreEvent.mutateAsync(ev.id)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore
                  </Button>
                </div>
              ))}
            </section>
          ) : null}

          {reminders.length > 0 ? (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">
                Reminders ({reminders.length})
              </h3>
              {reminders.map((rem) => (
                <div
                  key={rem.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3"
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="muted">{rem.channel}</Badge>
                    <span className="text-sm font-medium">
                      {formatInTimeZone(
                        new Date(rem.remind_at),
                        timezone,
                        "MMM d, HH:mm"
                      )}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void restoreReminder.mutateAsync(rem.id)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore
                  </Button>
                </div>
              ))}
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}

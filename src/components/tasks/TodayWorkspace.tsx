"use client";

import { useState } from "react";
import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import {
  AlertOctagon,
  ArrowRightCircle,
  CheckCircle2,
  Flame,
  ListTodo,
  Plus,
  Sparkles,
} from "lucide-react";
import {
  useCategoriesQuery,
  useDailySummaryQuery,
  useDeleteTaskMutation,
  useUpdateTaskMutation,
} from "@/hooks/use-planning-queries";
import type { EnrichedTask } from "@/lib/planning-operations";
import type { ProfileRow, SettingsRow, UrgencyColorsConfig } from "@/types/database";
import { TaskRow } from "@/components/tasks/TaskRow";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import { ListSkeleton } from "@/components/shared/LoadingSkeletons";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface TodayWorkspaceProps {
  profile: ProfileRow;
  settings: SettingsRow;
}

export function TodayWorkspace({ profile, settings }: TodayWorkspaceProps) {
  const summaryQuery = useDailySummaryQuery();
  const categoriesQuery = useCategoriesQuery();
  const updateTask = useUpdateTaskMutation();
  const deleteTask = useDeleteTaskMutation();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<EnrichedTask | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const summary = summaryQuery.data;
  const categories = categoriesQuery.data ?? [];
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const urgencyColors = settings.urgency_colors as
    | Partial<UrgencyColorsConfig>
    | undefined;

  const todayDateStr = formatInTimeZone(
    new Date(),
    profile.timezone,
    "yyyy-MM-dd"
  );

  async function moveAllOverdueToTomorrow(): Promise<void> {
    if (!summary?.overdueTasks.length) return;
    setBulkBusy(true);
    try {
      const tomorrowStr = formatInTimeZone(
        addDays(new Date(), 1),
        profile.timezone,
        "yyyy-MM-dd"
      );
      const tomorrowIso = fromZonedTime(
        `${tomorrowStr} 18:00:00`,
        profile.timezone
      ).toISOString();

      await Promise.all(
        summary.overdueTasks.map((t) =>
          updateTask.mutateAsync({
            id: t.id,
            data: { due_at: tomorrowIso, due_time_set: true },
          })
        )
      );
      await summaryQuery.refetch();
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Today
          </h2>
          <p className="text-xs text-muted-foreground">
            {formatInTimeZone(
              new Date(),
              profile.timezone,
              "EEEE, MMMM d, yyyy"
            )}{" "}
            · {profile.timezone}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {summary && summary.overdueTasks.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              disabled={bulkBusy}
              onClick={() => void moveAllOverdueToTomorrow()}
            >
              <ArrowRightCircle className="h-4 w-4" />
              Move overdue to tomorrow ({summary.overdueTasks.length})
            </Button>
          ) : null}

          <Button
            variant="outline"
            size="sm"
            onClick={() => setReviewOpen((o) => !o)}
          >
            <Sparkles className="h-4 w-4" />
            End-of-day review
          </Button>

          <Button
            size="sm"
            onClick={() => {
              setEditingTask(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add task for today
          </Button>
        </div>
      </div>

      {/* Live counters */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Remaining
            </CardTitle>
            <ListTodo className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="text-2xl font-bold tabular-nums">
            {summary?.counters.remainingToday ?? 0}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Completed today
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent className="text-2xl font-bold tabular-nums">
            {summary?.counters.completedToday ?? 0}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Overdue
            </CardTitle>
            <AlertOctagon className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent className="text-2xl font-bold tabular-nums">
            {summary?.counters.overdue ?? 0}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              High urgency
            </CardTitle>
            <Flame className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent className="text-2xl font-bold tabular-nums">
            {summary?.counters.highUrgency ?? 0}
          </CardContent>
        </Card>
      </div>

      {reviewOpen && summary ? (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-base">End-of-Day Review</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {[...summary.overdueTasks, ...summary.todayTasks].length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Nothing left open for today!
              </p>
            ) : (
              [...summary.overdueTasks, ...summary.todayTasks].map((task) => (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3"
                >
                  <span className="text-sm font-medium">{task.title}</span>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void updateTask.mutateAsync({
                          id: task.id,
                          data: { status: "completed" },
                        })
                      }
                    >
                      Complete
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void updateTask.mutateAsync({
                          id: task.id,
                          data: {
                            due_at: fromZonedTime(
                              `${formatInTimeZone(
                                addDays(new Date(), 1),
                                profile.timezone,
                                "yyyy-MM-dd"
                              )} 18:00:00`,
                              profile.timezone
                            ).toISOString(),
                            due_time_set: true,
                          },
                        })
                      }
                    >
                      Tomorrow
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void deleteTask.mutateAsync(task.id)}
                    >
                      Drop
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      {summaryQuery.isLoading ? (
        <ListSkeleton rows={4} />
      ) : (
        <div className="space-y-6">
          {summary && summary.overdueTasks.length > 0 ? (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-destructive">
                  Overdue
                </h3>
                <Badge variant="destructive">
                  {summary.overdueTasks.length}
                </Badge>
              </div>
              {summary.overdueTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  timezone={profile.timezone}
                  timeFormat={settings.time_format}
                  category={
                    task.category_id ? catMap.get(task.category_id) : undefined
                  }
                  urgencyColors={urgencyColors}
                  onToggleComplete={(t) =>
                    void updateTask.mutateAsync({
                      id: t.id,
                      data: { status: "completed" },
                    })
                  }
                  onEdit={(t) => {
                    setEditingTask(t);
                    setModalOpen(true);
                  }}
                  onDelete={(t) => void deleteTask.mutateAsync(t.id)}
                />
              ))}
            </section>
          ) : null}

          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold text-foreground">
              Due Today (Sorted by Urgency)
            </h3>
            {!summary || summary.todayTasks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-xs text-muted-foreground">
                No tasks due today.
              </p>
            ) : (
              summary.todayTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  timezone={profile.timezone}
                  timeFormat={settings.time_format}
                  category={
                    task.category_id ? catMap.get(task.category_id) : undefined
                  }
                  urgencyColors={urgencyColors}
                  onToggleComplete={(t) =>
                    void updateTask.mutateAsync({
                      id: t.id,
                      data: { status: "completed" },
                    })
                  }
                  onEdit={(t) => {
                    setEditingTask(t);
                    setModalOpen(true);
                  }}
                  onDelete={(t) => void deleteTask.mutateAsync(t.id)}
                />
              ))
            )}
          </section>

          {summary && summary.carriedForwardTasks.length > 0 ? (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-foreground">
                  Carried Forward
                </h3>
                <Badge variant="muted">
                  {summary.carriedForwardTasks.length}
                </Badge>
              </div>
              {summary.carriedForwardTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  timezone={profile.timezone}
                  timeFormat={settings.time_format}
                  category={
                    task.category_id ? catMap.get(task.category_id) : undefined
                  }
                  urgencyColors={urgencyColors}
                  onToggleComplete={(t) =>
                    void updateTask.mutateAsync({
                      id: t.id,
                      data: { status: "completed" },
                    })
                  }
                  onEdit={(t) => {
                    setEditingTask(t);
                    setModalOpen(true);
                  }}
                  onDelete={(t) => void deleteTask.mutateAsync(t.id)}
                />
              ))}
            </section>
          ) : null}
        </div>
      )}

      {modalOpen ? (
        <TaskFormModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          timezone={profile.timezone}
          categories={categories}
          editingTask={editingTask}
          defaultDueDate={todayDateStr}
        />
      ) : null}
    </div>
  );
}

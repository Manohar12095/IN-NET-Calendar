"use client";

import { useState } from "react";
import { CheckSquare, Plus, Search } from "lucide-react";
import {
  useCategoriesQuery,
  useDeleteTaskMutation,
  useTasksQuery,
  useUpdateTaskMutation,
} from "@/hooks/use-planning-queries";
import type { EnrichedTask } from "@/lib/planning-operations";
import type { ProfileRow, SettingsRow, UrgencyColorsConfig } from "@/types/database";
import { TaskRow } from "@/components/tasks/TaskRow";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import { ListSkeleton } from "@/components/shared/LoadingSkeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const SMART_LIST_TABS = [
  { id: "all", label: "All Active" },
  { id: "today", label: "Today" },
  { id: "overdue", label: "Overdue" },
  { id: "this_week", label: "This Week" },
  { id: "no_deadline", label: "No Deadline" },
  { id: "completed", label: "Completed" },
] as const;

interface TasksWorkspaceProps {
  profile: ProfileRow;
  settings: SettingsRow;
}

export function TasksWorkspace({ profile, settings }: TasksWorkspaceProps) {
  const [smartList, setSmartList] =
    useState<(typeof SMART_LIST_TABS)[number]["id"]>("all");
  const [search, setSearch] = useState("");
  const [urgencyFilter, setUrgencyFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<EnrichedTask | null>(null);

  const tasksQuery = useTasksQuery({
    smart_list: smartList === "all" ? undefined : smartList,
    urgency: urgencyFilter || undefined,
    category_id: categoryFilter || undefined,
    search: search || undefined,
  });
  const categoriesQuery = useCategoriesQuery();
  const updateTask = useUpdateTaskMutation();
  const deleteTask = useDeleteTaskMutation();

  const categories = categoriesQuery.data ?? [];
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const tasks = (tasksQuery.data ?? []).filter((t) => {
    if (smartList === "all" && t.status === "completed") return false;
    return !t.parent_task_id;
  });

  const urgencyColors = settings.urgency_colors as
    | Partial<UrgencyColorsConfig>
    | undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Tasks
          </h2>
          <p className="text-xs text-muted-foreground">
            Sorted automatically by dynamic urgency and deadline in{" "}
            {profile.timezone}
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingTask(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Task
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-card p-1.5">
        {SMART_LIST_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSmartList(tab.id)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              smartList === tab.id
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Filter tasks by title, notes, or #tag..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          aria-label="Filter by urgency"
          value={urgencyFilter}
          onChange={(e) => setUrgencyFilter(e.target.value)}
          className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
        >
          <option value="">All urgencies</option>
          <option value="emergency">Emergency</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
        >
          <option value="">All categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      {tasksQuery.isLoading ? (
        <ListSkeleton rows={5} />
      ) : tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <CheckSquare className="mb-2.5 h-8 w-8 text-muted-foreground/70" />
          <p className="text-sm font-medium text-foreground">No matching tasks</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Create a task or press <kbd className="rounded border px-1">Ctrl+K</kbd>{" "}
            to quick-add with natural language.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              timezone={profile.timezone}
              timeFormat={settings.time_format}
              category={
                task.category_id ? catMap.get(task.category_id) : undefined
              }
              urgencyColors={urgencyColors}
              compact={settings.density === "compact"}
              onToggleComplete={(t) =>
                void updateTask.mutateAsync({
                  id: t.id,
                  data: {
                    status: t.status === "completed" ? "todo" : "completed",
                  },
                })
              }
              onEdit={(t) => {
                setEditingTask(t);
                setModalOpen(true);
              }}
              onDelete={(t) => void deleteTask.mutateAsync(t.id)}
            />
          ))}
        </div>
      )}

      {modalOpen ? (
        <TaskFormModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          timezone={profile.timezone}
          categories={categories}
          editingTask={editingTask}
        />
      ) : null}
    </div>
  );
}

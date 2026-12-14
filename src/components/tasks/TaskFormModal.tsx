"use client";

import { useState } from "react";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { Loader2, X } from "lucide-react";
import {
  useCreateTaskMutation,
  useTasksQuery,
  useUpdateTaskMutation,
} from "@/hooks/use-planning-queries";
import type { EnrichedTask } from "@/lib/planning-operations";
import { UrgencySelector } from "@/components/tasks/UrgencySelector";
import { ReminderChipList } from "@/components/reminders/ReminderChipList";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { CategoryRow, UrgencyLevel } from "@/types/database";

const RRULE_PRESETS = [
  { label: "Does not repeat", value: "" },
  { label: "Daily", value: "FREQ=DAILY" },
  { label: "Weekdays (Mon–Fri)", value: "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR" },
  { label: "Weekly", value: "FREQ=WEEKLY" },
  { label: "Monthly", value: "FREQ=MONTHLY" },
  { label: "Yearly", value: "FREQ=YEARLY" },
];

interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  timezone: string;
  categories: CategoryRow[];
  editingTask?: EnrichedTask | null;
  defaultDueDate?: string; // yyyy-MM-dd
}

export function TaskFormModal({
  open,
  onClose,
  timezone,
  categories,
  editingTask,
  defaultDueDate,
}: TaskFormModalProps) {
  const createMutation = useCreateTaskMutation();
  const updateMutation = useUpdateTaskMutation();

  const initialDateStr = editingTask?.due_at
    ? formatInTimeZone(new Date(editingTask.due_at), timezone, "yyyy-MM-dd")
    : defaultDueDate ?? "";
  const initialTimeStr =
    editingTask?.due_at && editingTask.due_time_set
      ? formatInTimeZone(new Date(editingTask.due_at), timezone, "HH:mm")
      : "";

  const [title, setTitle] = useState(editingTask?.title ?? "");
  const [description, setDescription] = useState(
    editingTask?.description ?? ""
  );
  const [dueDate, setDueDate] = useState(initialDateStr);
  const [dueTime, setDueTime] = useState(initialTimeStr);
  const [urgency, setUrgency] = useState<UrgencyLevel>(
    editingTask?.urgency ?? "medium"
  );
  const [urgencyIsManual, setUrgencyIsManual] = useState<boolean>(
    editingTask?.urgency_is_manual ?? false
  );
  const [importance, setImportance] = useState<boolean>(
    editingTask?.importance ?? false
  );
  const [categoryId, setCategoryId] = useState<string>(
    editingTask?.category_id ?? ""
  );
  const [estimatedMinutes, setEstimatedMinutes] = useState<string>(
    editingTask?.estimated_minutes ? String(editingTask.estimated_minutes) : ""
  );
  const [rrule, setRrule] = useState<string>(editingTask?.rrule ?? "");
  const [tagsRaw, setTagsRaw] = useState<string>(
    (editingTask?.tags ?? []).join(", ")
  );
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const subtasksQuery = useTasksQuery(
    editingTask ? { limit: 100 } as never : undefined
  );
  const subtasks = (subtasksQuery.data ?? []).filter(
    (t) => editingTask && t.parent_task_id === editingTask.id
  );

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError("Task title is required.");
      return;
    }

    let dueAtIso: string | null = null;
    const dueTimeSet = Boolean(dueTime.trim());
    if (dueDate.trim()) {
      const timePart = dueTimeSet ? `${dueTime}:00` : "23:59:00";
      dueAtIso = fromZonedTime(`${dueDate} ${timePart}`, timezone).toISOString();
    }

    const tags = tagsRaw
      .split(",")
      .map((t) => t.trim().replace(/^#/, ""))
      .filter(Boolean);

    const est = estimatedMinutes.trim()
      ? Number.parseInt(estimatedMinutes, 10)
      : null;

    try {
      if (editingTask) {
        await updateMutation.mutateAsync({
          id: editingTask.id,
          data: {
            title: title.trim(),
            description: description.trim() || null,
            due_at: dueAtIso,
            due_time_set: dueTimeSet,
            urgency,
            urgency_is_manual: urgencyIsManual,
            importance,
            category_id: categoryId || null,
            estimated_minutes: est && !Number.isNaN(est) ? est : null,
            rrule: rrule.trim() || null,
            tags,
          },
        });
      } else {
        await createMutation.mutateAsync({
          title: title.trim(),
          description: description.trim() || null,
          due_at: dueAtIso,
          due_time_set: dueTimeSet,
          status: "todo",
          urgency,
          urgency_is_manual: urgencyIsManual,
          importance,
          category_id: categoryId || null,
          estimated_minutes: est && !Number.isNaN(est) ? est : null,
          rrule: rrule.trim() || null,
          tags,
        });
      }
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Unable to save task."
      );
    }
  }

  async function handleAddSubtask(): Promise<void> {
    if (!editingTask || !newSubtaskTitle.trim()) return;
    await createMutation.mutateAsync({
      title: newSubtaskTitle.trim(),
      parent_task_id: editingTask.id,
      status: "todo",
      urgency: "medium",
      urgency_is_manual: false,
      importance: false,
      due_time_set: false,
    });
    setNewSubtaskTitle("");
  }

  const busy = createMutation.isPending || updateMutation.isPending;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingTask ? "Edit task" : "Create task"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/75 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">
            {editingTask ? "Edit Task" : "New Task"}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {formError ? (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {formError}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              placeholder="e.g., Submit math assignment"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-desc">Notes / description</Label>
            <textarea
              id="task-desc"
              rows={2}
              placeholder="Optional details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-input bg-background/80 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="task-due-date">Due date ({timezone})</Label>
              <Input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-due-time">Due time (optional)</Label>
              <Input
                id="task-due-time"
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Urgency</Label>
            <UrgencySelector
              value={urgency}
              isManual={urgencyIsManual}
              onChange={(u, manual) => {
                setUrgency(u);
                setUrgencyIsManual(manual);
              }}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <Label htmlFor="task-importance">Important priority flag</Label>
              <p className="text-xs text-muted-foreground">
                Boosts dynamic urgency tier automatically
              </p>
            </div>
            <Switch
              id="task-importance"
              checked={importance}
              onCheckedChange={setImportance}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="task-category">Category</Label>
              <select
                id="task-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm text-foreground"
              >
                <option value="">None</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-effort">Estimated minutes</Label>
              <Input
                id="task-effort"
                type="number"
                min={1}
                max={1440}
                placeholder="e.g., 45"
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="task-rrule">Recurrence</Label>
              <select
                id="task-rrule"
                value={
                  RRULE_PRESETS.some((p) => p.value === rrule) ? rrule : "custom"
                }
                onChange={(e) => {
                  if (e.target.value !== "custom") setRrule(e.target.value);
                }}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm text-foreground"
              >
                {RRULE_PRESETS.map((p) => (
                  <option key={p.label} value={p.value}>
                    {p.label}
                  </option>
                ))}
                <option value="custom">Custom RRULE</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-tags">Tags (comma separated)</Label>
              <Input
                id="task-tags"
                placeholder="college, exam"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
              />
            </div>
          </div>

          {rrule && !RRULE_PRESETS.some((p) => p.value === rrule) ? (
            <div className="space-y-1.5">
              <Label htmlFor="task-custom-rrule">Custom RRULE string</Label>
              <Input
                id="task-custom-rrule"
                placeholder="FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE"
                value={rrule}
                onChange={(e) => setRrule(e.target.value)}
              />
            </div>
          ) : null}

          {editingTask ? (
            <div className="space-y-3 border-t border-border pt-3">
              <div className="space-y-2">
                <Label>Subtasks / Checklist</Label>
                {subtasks.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs"
                  >
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sub.status === "completed"}
                        onChange={() =>
                          void updateMutation.mutateAsync({
                            id: sub.id,
                            data: {
                              status:
                                sub.status === "completed"
                                  ? "todo"
                                  : "completed",
                            },
                          })
                        }
                      />
                      <span
                        className={
                          sub.status === "completed"
                            ? "line-through text-muted-foreground"
                            : ""
                        }
                      >
                        {sub.title}
                      </span>
                    </label>
                  </div>
                ))}
                <div className="flex gap-2">
                  <Input
                    placeholder="Add subtask..."
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleAddSubtask()}
                  >
                    Add
                  </Button>
                </div>
              </div>

              <ReminderChipList
                taskId={editingTask.id}
                referenceTimeIso={editingTask.due_at}
                timezone={timezone}
              />
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : editingTask ? (
                "Save changes"
              ) : (
                "Create task"
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

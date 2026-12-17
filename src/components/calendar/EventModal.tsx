"use client";

import { useState } from "react";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { Loader2, Trash2, X } from "lucide-react";
import {
  useCreateEventMutation,
  useDeleteEventMutation,
  useUpdateEventMutation,
} from "@/hooks/use-planning-queries";
import type { ExpandedEventOccurrence } from "@/lib/planning-operations";
import { ReminderChipList } from "@/components/reminders/ReminderChipList";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { CategoryRow } from "@/types/database";

const RRULE_PRESETS = [
  { label: "Does not repeat", value: "" },
  { label: "Daily", value: "FREQ=DAILY" },
  { label: "Weekdays", value: "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR" },
  { label: "Weekly", value: "FREQ=WEEKLY" },
  { label: "Monthly", value: "FREQ=MONTHLY" },
  { label: "Yearly", value: "FREQ=YEARLY" },
];

interface EventModalProps {
  open: boolean;
  onClose: () => void;
  timezone: string;
  categories: CategoryRow[];
  editingEvent?: ExpandedEventOccurrence | null;
  defaultDateKey?: string;
}

export function EventModal({
  open,
  onClose,
  timezone,
  categories,
  editingEvent,
  defaultDateKey,
}: EventModalProps) {
  const createEvent = useCreateEventMutation();
  const updateEvent = useUpdateEventMutation();
  const deleteEvent = useDeleteEventMutation();

  // Display and edit in the user's profile timezone so the modal matches the
  // calendar view (which always renders occurrences in profile timezone),
  // even for events imported/created via API with a different stored timezone.
  const evTz = timezone;
  const fallbackDate =
    defaultDateKey ??
    formatInTimeZone(new Date(), timezone, "yyyy-MM-dd");

  const initDate = editingEvent
    ? formatInTimeZone(new Date(editingEvent.start_at), evTz, "yyyy-MM-dd")
    : fallbackDate;
  const initStartTime = editingEvent
    ? formatInTimeZone(new Date(editingEvent.start_at), evTz, "HH:mm")
    : "09:00";
  const initEndDate = editingEvent?.end_at
    ? formatInTimeZone(new Date(editingEvent.end_at), evTz, "yyyy-MM-dd")
    : initDate;
  const initEndTime = editingEvent?.end_at
    ? formatInTimeZone(new Date(editingEvent.end_at), evTz, "HH:mm")
    : "10:00";

  const [title, setTitle] = useState(editingEvent?.title ?? "");
  const [description, setDescription] = useState(
    editingEvent?.description ?? ""
  );
  const [startDate, setStartDate] = useState(initDate);
  const [startTime, setStartTime] = useState(initStartTime);
  const [endDate, setEndDate] = useState(initEndDate);
  const [endTime, setEndTime] = useState(initEndTime);
  const [allDay, setAllDay] = useState(editingEvent?.all_day ?? false);
  const [location, setLocation] = useState(editingEvent?.location ?? "");
  const [categoryId, setCategoryId] = useState(
    editingEvent?.category_id ?? ""
  );
  const [color, setColor] = useState(editingEvent?.color ?? "");
  const [notes, setNotes] = useState(editingEvent?.notes ?? "");
  const [rrule, setRrule] = useState(editingEvent?.rrule ?? "");
  const [editScope, setEditScope] = useState<"series" | "occurrence">(
    editingEvent?.is_recurring ? "occurrence" : "series"
  );
  const [formError, setFormError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError("Event title is required.");
      return;
    }

    const startIso = allDay
      ? fromZonedTime(`${startDate} 00:00:00`, evTz).toISOString()
      : fromZonedTime(`${startDate} ${startTime}:00`, evTz).toISOString();

    const endIso = allDay
      ? fromZonedTime(`${endDate || startDate} 23:59:59`, evTz).toISOString()
      : fromZonedTime(
          `${endDate || startDate} ${endTime || startTime}:00`,
          evTz
        ).toISOString();

    if (new Date(endIso).getTime() < new Date(startIso).getTime()) {
      setFormError("End time must be after start time.");
      return;
    }

    try {
      if (editingEvent) {
        await updateEvent.mutateAsync({
          id: editingEvent.event_id,
          data: {
            title: title.trim(),
            description: description.trim() || null,
            start_at: startIso,
            end_at: endIso,
            all_day: allDay,
            location: location.trim() || null,
            category_id: categoryId || null,
            color: color || null,
            notes: notes.trim() || null,
            rrule: rrule.trim() || null,
            timezone: evTz,
            ...(editingEvent.is_recurring
              ? {
                  edit_scope: editScope,
                  occurrence_start_at: editingEvent.start_at,
                }
              : {}),
          },
        });
      } else {
        await createEvent.mutateAsync({
          title: title.trim(),
          description: description.trim() || null,
          start_at: startIso,
          end_at: endIso,
          all_day: allDay,
          location: location.trim() || null,
          category_id: categoryId || null,
          color: color || null,
          notes: notes.trim() || null,
          rrule: rrule.trim() || null,
          timezone: evTz,
        });
      }
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Unable to save event."
      );
    }
  }

  async function handleDelete(scope: "series" | "occurrence"): Promise<void> {
    if (!editingEvent) return;
    await deleteEvent.mutateAsync({
      id: editingEvent.event_id,
      scope,
      occurrenceStartAt: editingEvent.start_at,
    });
    onClose();
  }

  const busy =
    createEvent.isPending || updateEvent.isPending || deleteEvent.isPending;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingEvent ? "Edit event" : "Create event"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/75 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">
            {editingEvent ? "Edit Event" : "New Event"}
          </h2>
          <button
            type="button"
            aria-label="Close event modal"
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted cursor-pointer"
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
          {editingEvent?.is_recurring ? (
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs">
              <p className="font-semibold">Recurring event edit scope</p>
              <div className="mt-2 flex gap-3">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="editScope"
                    checked={editScope === "occurrence"}
                    onChange={() => setEditScope("occurrence")}
                  />
                  This occurrence only
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="editScope"
                    checked={editScope === "series"}
                    onChange={() => setEditScope("series")}
                  />
                  Entire series
                </label>
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="ev-title">Title</Label>
            <Input
              id="ev-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Team sync"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <Label htmlFor="ev-all-day">All-day event</Label>
            <Switch
              id="ev-all-day"
              checked={allDay}
              onCheckedChange={setAllDay}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ev-start-date">Start date</Label>
              <Input
                id="ev-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            {!allDay ? (
              <div className="space-y-1.5">
                <Label htmlFor="ev-start-time">Start time</Label>
                <Input
                  id="ev-start-time"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="ev-end-date">End date</Label>
              <Input
                id="ev-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            {!allDay ? (
              <div className="space-y-1.5">
                <Label htmlFor="ev-end-time">End time</Label>
                <Input
                  id="ev-end-time"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ev-location">Location</Label>
              <Input
                id="ev-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Room or link"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-category">Category</Label>
              <select
                id="ev-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm"
              >
                <option value="">None</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ev-rrule">Recurrence</Label>
              <select
                id="ev-rrule"
                value={
                  RRULE_PRESETS.some((p) => p.value === rrule) ? rrule : "custom"
                }
                onChange={(e) => {
                  if (e.target.value !== "custom") setRrule(e.target.value);
                }}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm"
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
              <Label htmlFor="ev-color">Custom color</Label>
              <Input
                id="ev-color"
                type="color"
                value={color || "#6366f1"}
                onChange={(e) => setColor(e.target.value)}
                className="h-9 p-1"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ev-notes">Notes / Description</Label>
            <textarea
              id="ev-notes"
              rows={2}
              value={notes || description}
              onChange={(e) => {
                setNotes(e.target.value);
                setDescription(e.target.value);
              }}
              className="w-full rounded-lg border border-input bg-background/80 px-3 py-2 text-sm"
            />
          </div>

          {editingEvent ? (
            <div className="border-t border-border pt-3">
              <ReminderChipList
                eventId={editingEvent.event_id}
                referenceTimeIso={editingEvent.start_at}
                timezone={evTz}
              />
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {editingEvent ? (
              <div className="flex gap-1.5">
                {editingEvent.is_recurring ? (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={busy}
                    onClick={() => void handleDelete("occurrence")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete occurrence
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={busy}
                  onClick={() => void handleDelete("series")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {editingEvent.is_recurring ? "Delete series" : "Delete"}
                </Button>
              </div>
            ) : (
              <div />
            )}

            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : editingEvent ? (
                  "Save changes"
                ) : (
                  "Create event"
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

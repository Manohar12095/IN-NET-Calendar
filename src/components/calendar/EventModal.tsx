"use client";

import { useEffect, useState } from "react";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { Copy, Link2, Loader2, Paperclip, Trash2, UserPlus, X } from "lucide-react";
import {
  useCreateEventMutation,
  useDeleteEventMutation,
  useUpdateEventMutation,
} from "@/hooks/use-planning-queries";
import type { UserCalendarItem, EventTemplateItem } from "@/components/calendar/CalendarParityPanels";
import type { ExpandedEventOccurrence } from "@/lib/planning-operations";
import { ReminderChipList } from "@/components/reminders/ReminderChipList";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { CategoryRow, EventAvailability, EventVisibility } from "@/types/database";

const RRULE_PRESETS = [
  { label: "Does not repeat", value: "" },
  { label: "Every day", value: "FREQ=DAILY" },
  { label: "Every weekday (Mon–Fri)", value: "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR" },
  { label: "Every week", value: "FREQ=WEEKLY" },
  { label: "Every two weeks", value: "FREQ=WEEKLY;INTERVAL=2" },
  { label: "Every month", value: "FREQ=MONTHLY" },
  { label: "Every year", value: "FREQ=YEARLY" },
];

const WEEKDAY_CODES = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;

interface EventModalProps {
  open: boolean;
  onClose: () => void;
  timezone: string;
  categories: CategoryRow[];
  calendars?: UserCalendarItem[];
  editingEvent?: ExpandedEventOccurrence | null;
  defaultDateKey?: string;
}

export function EventModal({
  open,
  onClose,
  timezone,
  categories,
  calendars = [],
  editingEvent,
  defaultDateKey,
}: EventModalProps) {
  const createEvent = useCreateEventMutation();
  const updateEvent = useUpdateEventMutation();
  const deleteEvent = useDeleteEventMutation();

  const evTz = timezone;
  const fallbackDate =
    defaultDateKey ?? formatInTimeZone(new Date(), timezone, "yyyy-MM-dd");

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
  const [description, setDescription] = useState(editingEvent?.description ?? "");
  const [startDate, setStartDate] = useState(initDate);
  const [startTime, setStartTime] = useState(initStartTime);
  const [endDate, setEndDate] = useState(initEndDate);
  const [endTime, setEndTime] = useState(initEndTime);
  const [allDay, setAllDay] = useState(editingEvent?.all_day ?? false);
  const [location, setLocation] = useState(editingEvent?.location ?? "");
  const [meetingLink, setMeetingLink] = useState(editingEvent?.meeting_link ?? "");
  const [calendarId, setCalendarId] = useState(
    editingEvent?.calendar_id ?? calendars.find((c) => c.is_default)?.id ?? ""
  );
  const [categoryId, setCategoryId] = useState(editingEvent?.category_id ?? "");
  const [availability, setAvailability] = useState<EventAvailability>(
    editingEvent?.availability ?? "busy"
  );
  const [visibility, setVisibility] = useState<EventVisibility>(
    editingEvent?.visibility ?? "default"
  );
  const [color, setColor] = useState(editingEvent?.color ?? "");
  const [notes, setNotes] = useState(editingEvent?.notes ?? "");
  const [rrule, setRrule] = useState(editingEvent?.rrule ?? "");
  const [customDays, setCustomDays] = useState<string[]>([]);
  const [repeatCount, setRepeatCount] = useState("");
  const [editScope, setEditScope] = useState<"series" | "occurrence" | "future">(
    editingEvent?.is_recurring ? "occurrence" : "series"
  );

  // Attendees & Templates state
  const [attendees, setAttendees] = useState<
    Array<{ id: string; email: string; name: string | null; role: string; rsvp_status: string }>
  >([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"required" | "optional">("required");
  const [templates, setTemplates] = useState<EventTemplateItem[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      const tplRes = await fetch("/api/scheduling/templates");
      if (tplRes.ok) {
        const tJson = await tplRes.json();
        setTemplates(tJson.templates ?? []);
      }
      if (editingEvent?.event_id) {
        const attRes = await fetch(`/api/events/${editingEvent.event_id}/attendees`);
        if (attRes.ok) {
          const aJson = await attRes.json();
          setAttendees(aJson.attendees ?? []);
        }
      }
    })();
  }, [editingEvent?.event_id, open]);

  if (!open) return null;

  function applyCustomWeekdays(days: string[], countStr: string) {
    if (days.length === 0) return;
    let built = `FREQ=WEEKLY;BYDAY=${days.join(",")}`;
    const c = Number(countStr);
    if (c > 0) built += `;COUNT=${c}`;
    setRrule(built);
  }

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
      : fromZonedTime(`${endDate || startDate} ${endTime || startTime}:00`, evTz).toISOString();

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
            meeting_link: meetingLink.trim() || null,
            calendar_id: calendarId || null,
            category_id: categoryId || null,
            availability,
            visibility,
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
          meeting_link: meetingLink.trim() || null,
          calendar_id: calendarId || null,
          category_id: categoryId || null,
          availability,
          visibility,
          color: color || null,
          notes: notes.trim() || null,
          rrule: rrule.trim() || null,
          timezone: evTz,
        });
      }
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to save event.");
    }
  }

  async function handleDuplicateEvent() {
    if (!title.trim()) return;
    const startIso = fromZonedTime(`${startDate} ${startTime}:00`, evTz).toISOString();
    const endIso = fromZonedTime(`${endDate || startDate} ${endTime || startTime}:00`, evTz).toISOString();
    await createEvent.mutateAsync({
      title: `${title.trim()} (Copy)`,
      description: description.trim() || null,
      start_at: startIso,
      end_at: endIso,
      all_day: allDay,
      location: location.trim() || null,
      meeting_link: meetingLink.trim() || null,
      calendar_id: calendarId || null,
      category_id: categoryId || null,
      availability,
      visibility,
      color: color || null,
      notes: notes.trim() || null,
      timezone: evTz,
    });
    onClose();
  }

  async function handleInviteAttendee() {
    if (!editingEvent?.event_id || !inviteEmail.trim()) return;
    const res = await fetch(`/api/events/${editingEvent.event_id}/attendees`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
    });
    if (res.ok) {
      const json = await res.json();
      setAttendees((prev) => [
        ...prev.filter((a) => a.email !== json.attendee.email),
        json.attendee,
      ]);
      setInviteEmail("");
      setNotice(`Invitation sent to ${json.attendee.email}.`);
    }
  }

  async function handleAttachmentUpload(file: File) {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/storage/upload", { method: "POST", body: fd });
    const json = (await res.json().catch(() => null)) as {
      url?: string;
      path?: string;
      error?: string;
    } | null;
    if (!res.ok || !json?.url) {
      setFormError(json?.error ?? "Attachment upload failed");
      return;
    }
    const line = `Attachment (${file.name}): ${json.url}`;
    setNotes((prev) => (prev ? `${prev}\n${line}` : line));
    setNotice(`Attached ${file.name} securely.`);
  }

  async function saveAsTemplate() {
    if (!title.trim()) return;
    const res = await fetch("/api/scheduling/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: title.trim().slice(0, 60),
        title: title.trim(),
        description: description.trim() || null,
        duration_minutes: 60,
        location: location.trim() || null,
        meeting_link: meetingLink.trim() || null,
        color: color || null,
        availability,
      }),
    });
    if (res.ok) setNotice("Saved event template cleanly.");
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
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-foreground">
              {editingEvent ? "Edit Event" : "New Event"}
            </h2>
            {editingEvent?.source_provider && editingEvent.source_provider !== "local" ? (
              <Badge variant="outline" className="text-[10px]">
                Source: {editingEvent.source_provider}
              </Badge>
            ) : null}
          </div>
          <div className="flex items-center gap-1.5">
            {templates.length > 0 && !editingEvent ? (
              <select
                onChange={(e) => {
                  const t = templates.find((item) => item.id === e.target.value);
                  if (t) {
                    setTitle(t.title);
                    setDescription(t.description ?? "");
                    setLocation(t.location ?? "");
                    setMeetingLink(t.meeting_link ?? "");
                    if (t.color) setColor(t.color);
                  }
                }}
                defaultValue=""
                className="h-8 rounded border border-input bg-background px-2 text-xs"
              >
                <option value="" disabled>Apply Template...</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            ) : null}
            <button
              type="button"
              aria-label="Close event modal"
              onClick={onClose}
              className="rounded-md p-1 text-muted-foreground hover:bg-muted cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {formError ? (
          <div role="alert" className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {formError}
          </div>
        ) : null}
        {notice ? (
          <div className="mb-4 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-xs text-primary">
            {notice}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          {editingEvent?.is_recurring ? (
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs">
              <p className="font-semibold">Recurring event edit scope</p>
              <div className="mt-2 flex flex-wrap gap-3">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" name="editScope" checked={editScope === "occurrence"} onChange={() => setEditScope("occurrence")} />
                  This occurrence only
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" name="editScope" checked={editScope === "future"} onChange={() => setEditScope("future")} />
                  This and future events
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" name="editScope" checked={editScope === "series"} onChange={() => setEditScope("series")} />
                  Entire series
                </label>
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="ev-title">Title</Label>
            <Input id="ev-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Team sync" autoFocus />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <Label htmlFor="ev-all-day">All-day event</Label>
            <Switch id="ev-all-day" checked={allDay} onCheckedChange={setAllDay} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ev-start-date">Start date</Label>
              <Input id="ev-start-date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            {!allDay ? (
              <div className="space-y-1.5">
                <Label htmlFor="ev-start-time">Start time</Label>
                <Input id="ev-start-time" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="ev-end-date">End date</Label>
              <Input id="ev-end-date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
            {!allDay ? (
              <div className="space-y-1.5">
                <Label htmlFor="ev-end-time">End time</Label>
                <Input id="ev-end-time" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </div>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ev-calendar">Calendar</Label>
              <select
                id="ev-calendar"
                value={calendarId}
                onChange={(e) => setCalendarId(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm"
              >
                <option value="">Default Calendar</option>
                {calendars.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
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
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-availability">Availability Status</Label>
              <select
                id="ev-availability"
                value={availability}
                onChange={(e) => setAvailability(e.target.value as EventAvailability)}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm"
              >
                <option value="busy">Busy</option>
                <option value="free">Free</option>
                <option value="tentative">Tentative</option>
                <option value="out_of_office">Out of Office</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-visibility">Visibility</Label>
              <select
                id="ev-visibility"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as EventVisibility)}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm"
              >
                <option value="default">Default</option>
                <option value="public">Public</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ev-location">Physical Location</Label>
              <Input id="ev-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Office, city, or venue" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-meeting-link" className="flex items-center gap-1">
                <Link2 className="h-3.5 w-3.5" /> Online Meeting URL
              </Label>
              <Input id="ev-meeting-link" value={meetingLink} onChange={(e) => setMeetingLink(e.target.value)} placeholder="https://meet..." />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ev-rrule">Recurrence</Label>
              <select
                id="ev-rrule"
                value={RRULE_PRESETS.some((p) => p.value === rrule) ? rrule : "custom"}
                onChange={(e) => {
                  if (e.target.value === "custom") {
                    if (!rrule || RRULE_PRESETS.some((p) => p.value === rrule)) {
                      setRrule("FREQ=WEEKLY;INTERVAL=2");
                    }
                  } else {
                    setRrule(e.target.value);
                  }
                }}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm"
              >
                {RRULE_PRESETS.map((p) => (
                  <option key={p.label} value={p.value}>{p.label}</option>
                ))}
                <option value="custom">Custom RRULE &amp; Builder</option>
              </select>
              {!RRULE_PRESETS.some((p) => p.value === rrule) ? (
                <div className="mt-2 space-y-2 rounded-lg border border-border p-2.5">
                  <div className="flex flex-wrap gap-1">
                    {WEEKDAY_CODES.map((day) => {
                      const active = customDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => {
                            const next = active
                              ? customDays.filter((d) => d !== day)
                              : [...customDays, day];
                            setCustomDays(next);
                            applyCustomWeekdays(next, repeatCount);
                          }}
                          className={`rounded px-2 py-0.5 text-[10px] border ${
                            active ? "bg-primary text-primary-foreground border-primary" : "border-border"
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      placeholder="Occurrences count (optional)"
                      value={repeatCount}
                      onChange={(e) => {
                        setRepeatCount(e.target.value);
                        if (customDays.length > 0) applyCustomWeekdays(customDays, e.target.value);
                      }}
                      className="h-7 text-xs"
                    />
                  </div>
                  <Input
                    aria-label="Custom RRULE string"
                    placeholder="e.g., FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE"
                    value={rrule}
                    onChange={(e) => setRrule(e.target.value)}
                    className="font-mono text-xs h-8"
                  />
                </div>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-color">Custom color</Label>
              <Input id="ev-color" type="color" value={color || "#6366f1"} onChange={(e) => setColor(e.target.value)} className="h-9 p-1" />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="ev-notes">Notes &amp; Attachments</Label>
              <label className="cursor-pointer inline-flex items-center gap-1 text-xs text-primary hover:underline">
                <Paperclip className="h-3 w-3" /> Upload Attachment
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleAttachmentUpload(f);
                  }}
                />
              </label>
            </div>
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

          {/* Attendee Invitations & RSVP */}
          {editingEvent ? (
            <div className="space-y-3 border-t border-border pt-3">
              <p className="text-xs font-semibold flex items-center gap-1.5">
                <UserPlus className="h-3.5 w-3.5 text-primary" />
                Guests &amp; Attendance ({attendees.length})
              </p>
              <div className="flex gap-2">
                <Input
                  placeholder="Invite guest email..."
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="h-8 text-xs flex-1"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as "required" | "optional")}
                  className="h-8 rounded border border-input bg-background px-2 text-xs"
                >
                  <option value="required">Required</option>
                  <option value="optional">Optional</option>
                </select>
                <Button type="button" size="sm" onClick={() => void handleInviteAttendee()} className="h-8 text-xs">
                  Invite
                </Button>
              </div>
              {attendees.map((a) => (
                <div key={a.id} className="flex items-center justify-between text-xs rounded border border-border px-2.5 py-1.5">
                  <span>{a.email} ({a.role})</span>
                  <Badge variant="outline" className="text-[10px]">{a.rsvp_status}</Badge>
                </div>
              ))}

              <ReminderChipList
                eventId={editingEvent.event_id}
                referenceTimeIso={editingEvent.start_at}
                timezone={evTz}
              />
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex flex-wrap gap-1.5">
              {editingEvent ? (
                <>
                  {editingEvent.is_recurring ? (
                    <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => void handleDelete("occurrence")}>
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete occurrence
                    </Button>
                  ) : null}
                  <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => void handleDelete("series")}>
                    <Trash2 className="h-3.5 w-3.5" />
                    {editingEvent.is_recurring ? "Delete series" : "Delete"}
                  </Button>
                  <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void handleDuplicateEvent()}>
                    <Copy className="h-3.5 w-3.5" />
                    Duplicate
                  </Button>
                </>
              ) : null}
              <Button type="button" variant="ghost" size="sm" onClick={() => void saveAsTemplate()} className="text-xs">
                Save Template
              </Button>
            </div>

            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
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

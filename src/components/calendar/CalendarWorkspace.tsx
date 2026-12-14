"use client";

import { useMemo, useState } from "react";
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderPlus,
  Plus,
} from "lucide-react";
import {
  useCategoriesQuery,
  useCreateCategoryMutation,
  useEventsQuery,
  useTasksQuery,
  useUpdateEventMutation,
} from "@/hooks/use-planning-queries";
import type { ExpandedEventOccurrence } from "@/lib/planning-operations";
import type { FreeSlot } from "@/lib/engines/free-slots";
import type {
  DefaultViewSetting,
  ProfileRow,
  SettingsRow,
  WeekStartSetting,
} from "@/types/database";
import { CalendarCell } from "@/components/calendar/CalendarCell";
import { EventChip } from "@/components/calendar/EventChip";
import { EventModal } from "@/components/calendar/EventModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const WEEK_STARTS_ON: Record<WeekStartSetting, 0 | 1 | 6> = {
  sunday: 0,
  monday: 1,
  saturday: 6,
};

const WEEKDAY_HEADERS: Record<WeekStartSetting, string[]> = {
  monday: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  sunday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  saturday: ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"],
};

interface CalendarWorkspaceProps {
  profile: ProfileRow;
  settings: SettingsRow;
}

export function CalendarWorkspace({
  profile,
  settings,
}: CalendarWorkspaceProps) {
  const [view, setView] = useState<DefaultViewSetting>(settings.default_view);
  const [anchorDate, setAnchorDate] = useState<Date>(() => {
    const ymd = formatInTimeZone(new Date(), profile.timezone, "yyyy-MM-dd");
    return new Date(`${ymd}T12:00:00`);
  });
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] =
    useState<ExpandedEventOccurrence | null>(null);
  const [defaultDateKey, setDefaultDateKey] = useState<string | undefined>();

  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState("#6366f1");
  const [showCategoryCreator, setShowCategoryCreator] = useState(false);

  const [freeSlots, setFreeSlots] = useState<FreeSlot[] | null>(null);
  const [slotDuration, setSlotDuration] = useState(60);

  const weekStartsOn = WEEK_STARTS_ON[settings.week_start];
  const todayKey = formatInTimeZone(new Date(), profile.timezone, "yyyy-MM-dd");

  const { rangeStartIso, rangeEndIso, gridDays } = useMemo(() => {
    if (view === "month") {
      const mStart = startOfWeek(startOfMonth(anchorDate), { weekStartsOn });
      const mEnd = endOfWeek(endOfMonth(anchorDate), { weekStartsOn });
      const days: Date[] = [];
      for (let d = mStart; d <= mEnd; d = addDays(d, 1)) {
        days.push(d);
      }
      return {
        rangeStartIso: fromZonedTime(
          `${format(mStart, "yyyy-MM-dd")} 00:00:00`,
          profile.timezone
        ).toISOString(),
        rangeEndIso: fromZonedTime(
          `${format(mEnd, "yyyy-MM-dd")} 23:59:59`,
          profile.timezone
        ).toISOString(),
        gridDays: days,
      };
    }

    if (view === "week") {
      const wStart = startOfWeek(anchorDate, { weekStartsOn });
      const wEnd = endOfWeek(anchorDate, { weekStartsOn });
      const days: Date[] = [];
      for (let d = wStart; d <= wEnd; d = addDays(d, 1)) {
        days.push(d);
      }
      return {
        rangeStartIso: fromZonedTime(
          `${format(wStart, "yyyy-MM-dd")} 00:00:00`,
          profile.timezone
        ).toISOString(),
        rangeEndIso: fromZonedTime(
          `${format(wEnd, "yyyy-MM-dd")} 23:59:59`,
          profile.timezone
        ).toISOString(),
        gridDays: days,
      };
    }

    if (view === "day") {
      const ymd = format(anchorDate, "yyyy-MM-dd");
      return {
        rangeStartIso: fromZonedTime(
          `${ymd} 00:00:00`,
          profile.timezone
        ).toISOString(),
        rangeEndIso: fromZonedTime(
          `${ymd} 23:59:59`,
          profile.timezone
        ).toISOString(),
        gridDays: [anchorDate],
      };
    }

    // Agenda: 14 days forward from anchor
    const endAgenda = addDays(anchorDate, 14);
    return {
      rangeStartIso: fromZonedTime(
        `${format(anchorDate, "yyyy-MM-dd")} 00:00:00`,
        profile.timezone
      ).toISOString(),
      rangeEndIso: fromZonedTime(
        `${format(endAgenda, "yyyy-MM-dd")} 23:59:59`,
        profile.timezone
      ).toISOString(),
      gridDays: Array.from({ length: 15 }, (_, i) => addDays(anchorDate, i)),
    };
  }, [anchorDate, profile.timezone, view, weekStartsOn]);

  const categoriesQuery = useCategoriesQuery();
  const eventsQuery = useEventsQuery({
    rangeStart: rangeStartIso,
    rangeEnd: rangeEndIso,
    categoryId: categoryFilter || undefined,
  });
  const tasksQuery = useTasksQuery({ limit: 200 } as never);
  const createCategory = useCreateCategoryMutation();
  const updateEvent = useUpdateEventMutation();

  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data]
  );
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const visibleEvents = useMemo(() => {
    return (eventsQuery.data ?? []).filter((ev) => {
      if (!ev.category_id) return true;
      const cat = categoryMap.get(ev.category_id);
      return cat ? cat.visible : true;
    });
  }, [eventsQuery.data, categoryMap]);

  const conflictCount = visibleEvents.filter((e) => e.has_conflict).length;

  const eventsByDateKey = useMemo(() => {
    const map = new Map<string, ExpandedEventOccurrence[]>();
    for (const ev of visibleEvents) {
      const key = formatInTimeZone(
        new Date(ev.start_at),
        profile.timezone,
        "yyyy-MM-dd"
      );
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [visibleEvents, profile.timezone]);

  const tasksData = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const tasksByDateKey = useMemo(() => {
    const map = new Map<string, typeof tasksData>();
    for (const t of tasksData) {
      if (!t.due_at || t.status === "completed") continue;
      const key = formatInTimeZone(
        new Date(t.due_at),
        profile.timezone,
        "yyyy-MM-dd"
      );
      const list = map.get(key) ?? [];
      list.push(t);
      map.set(key, list);
    }
    return map;
  }, [tasksData, profile.timezone]);

  function navigateStep(dir: -1 | 1): void {
    if (view === "month") {
      setAnchorDate((d) => (dir === 1 ? addMonths(d, 1) : subMonths(d, 1)));
    } else if (view === "week") {
      setAnchorDate((d) => (dir === 1 ? addWeeks(d, 1) : subWeeks(d, 1)));
    } else {
      setAnchorDate((d) => (dir === 1 ? addDays(d, 1) : subDays(d, 1)));
    }
  }

  function jumpToToday(): void {
    setAnchorDate(new Date(`${todayKey}T12:00:00`));
  }

  async function handleDropEventOnDate(
    eventId: string,
    origStartIso: string,
    origEndIso: string | null,
    targetDateKey: string
  ): Promise<void> {
    const origTime = formatInTimeZone(
      new Date(origStartIso),
      profile.timezone,
      "HH:mm:ss"
    );
    const nextStart = fromZonedTime(
      `${targetDateKey} ${origTime}`,
      profile.timezone
    );
    const durationMs = origEndIso
      ? new Date(origEndIso).getTime() - new Date(origStartIso).getTime()
      : 0;
    const nextEnd =
      origEndIso !== null
        ? new Date(nextStart.getTime() + durationMs).toISOString()
        : null;

    await updateEvent.mutateAsync({
      id: eventId,
      data: {
        start_at: nextStart.toISOString(),
        end_at: nextEnd,
      },
    });
  }

  async function handleResizeDuration(
    ev: ExpandedEventOccurrence,
    deltaMinutes: number
  ): Promise<void> {
    const baseEnd = ev.end_at
      ? new Date(ev.end_at).getTime()
      : new Date(ev.start_at).getTime() + 60 * 60_000;
    const nextEnd = Math.max(
      new Date(ev.start_at).getTime() + 15 * 60_000,
      baseEnd + deltaMinutes * 60_000
    );
    await updateEvent.mutateAsync({
      id: ev.event_id,
      data: { end_at: new Date(nextEnd).toISOString() },
    });
  }

  async function handleFindFreeSlots(): Promise<void> {
    const res = await fetch(
      `/api/calendar?mode=free_slots&range_start=${encodeURIComponent(
        rangeStartIso
      )}&range_end=${encodeURIComponent(rangeEndIso)}&duration_minutes=${slotDuration}`
    );
    if (res.ok) {
      const payload = (await res.json()) as { slots: FreeSlot[] };
      setFreeSlots(payload.slots);
    }
  }

  async function handleAddCategory(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!newCatName.trim()) return;
    await createCategory.mutateAsync({
      name: newCatName.trim(),
      color: newCatColor,
      visible: true,
    });
    setNewCatName("");
    setShowCategoryCreator(false);
  }

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous period"
            onClick={() => navigateStep(-1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={jumpToToday}>
            Today
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next period"
            onClick={() => navigateStep(1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>

          <h2 className="ml-1 text-lg font-semibold tracking-tight">
            {view === "day"
              ? format(anchorDate, "EEE, MMM d, yyyy")
              : format(anchorDate, "MMMM yyyy")}
          </h2>

          <Input
            type="month"
            aria-label="Jump to month"
            value={format(anchorDate, "yyyy-MM")}
            onChange={(e) => {
              if (e.target.value) {
                setAnchorDate(new Date(`${e.target.value}-01T12:00:00`));
              }
            }}
            className="h-8 w-36 text-xs"
          />

          {conflictCount > 0 ? (
            <Badge variant="destructive" className="gap-1">
              <AlertTriangle className="h-3 w-3" />
              {conflictCount} conflict{conflictCount > 1 ? "s" : ""}
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-border bg-muted/60 p-0.5 text-xs">
            {(["month", "week", "day", "agenda"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium capitalize transition-colors cursor-pointer",
                  view === v
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {v}
              </button>
            ))}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleFindFreeSlots()}
          >
            <Clock className="h-3.5 w-3.5" />
            Find free slots
          </Button>

          <Button
            size="sm"
            onClick={() => {
              setEditingEvent(null);
              setDefaultDateKey(format(anchorDate, "yyyy-MM-dd"));
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Event
          </Button>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCategoryFilter("")}
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-medium cursor-pointer",
            categoryFilter === ""
              ? "border-primary bg-primary/15 text-primary"
              : "border-border bg-card text-muted-foreground"
          )}
        >
          All categories
        </button>

        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() =>
              setCategoryFilter((prev) => (prev === cat.id ? "" : cat.id))
            }
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium cursor-pointer",
              categoryFilter === cat.id
                ? "border-primary bg-primary/15 text-foreground"
                : "border-border bg-card text-muted-foreground"
            )}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: cat.color }}
            />
            {cat.name}
          </button>
        ))}

        <button
          type="button"
          onClick={() => setShowCategoryCreator((s) => !s)}
          className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <FolderPlus className="h-3 w-3" />
          Add category
        </button>
      </div>

      {showCategoryCreator ? (
        <form
          onSubmit={handleAddCategory}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3"
        >
          <Input
            placeholder="Category name (e.g., College)"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            className="w-52"
          />
          <Input
            type="color"
            value={newCatColor}
            onChange={(e) => setNewCatColor(e.target.value)}
            className="h-9 w-14 p-1"
          />
          <Button type="submit" size="sm">
            Save category
          </Button>
        </form>
      ) : null}

      {freeSlots ? (
        <div className="rounded-xl border border-primary/40 bg-primary/5 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">
              Open {slotDuration}-minute slots in current view
            </p>
            <div className="flex items-center gap-2">
              <select
                value={slotDuration}
                onChange={(e) => setSlotDuration(Number(e.target.value))}
                className="h-8 rounded border border-input bg-background px-2 text-xs"
              >
                <option value={30}>30m</option>
                <option value={60}>60m</option>
                <option value={90}>90m</option>
                <option value={120}>120m</option>
              </select>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleFindFreeSlots()}
              >
                Refresh
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setFreeSlots(null)}
              >
                Close
              </Button>
            </div>
          </div>
          {freeSlots.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No free slots of that length in this range.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {freeSlots.slice(0, 8).map((slot) => (
                <button
                  key={slot.startUtc}
                  type="button"
                  onClick={() => {
                    setEditingEvent(null);
                    setDefaultDateKey(
                      formatInTimeZone(
                        new Date(slot.startUtc),
                        profile.timezone,
                        "yyyy-MM-dd"
                      )
                    );
                    setModalOpen(true);
                  }}
                  className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs hover:border-primary cursor-pointer"
                >
                  {formatInTimeZone(
                    new Date(slot.startUtc),
                    profile.timezone,
                    "EEE MMM d, HH:mm"
                  )}{" "}
                  –{" "}
                  {formatInTimeZone(
                    new Date(slot.endUtc),
                    profile.timezone,
                    "HH:mm"
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Views */}
      {view === "month" ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center text-xs font-medium text-muted-foreground">
            {WEEKDAY_HEADERS[settings.week_start].map((dayName) => (
              <div key={dayName} className="py-2">
                {dayName}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {gridDays.map((day) => {
              const dateKey = format(day, "yyyy-MM-dd");
              return (
                <CalendarCell
                  key={dateKey}
                  dateKey={dateKey}
                  dayNumber={format(day, "d")}
                  inCurrentMonth={isSameMonth(day, anchorDate)}
                  isToday={dateKey === todayKey}
                  events={eventsByDateKey.get(dateKey) ?? []}
                  tasks={tasksByDateKey.get(dateKey) ?? []}
                  timezone={profile.timezone}
                  timeFormat={settings.time_format}
                  categoryMap={categoryMap}
                  onSelectDate={(dk) => {
                    setEditingEvent(null);
                    setDefaultDateKey(dk);
                    setModalOpen(true);
                  }}
                  onSelectEvent={(ev) => {
                    setEditingEvent(ev);
                    setModalOpen(true);
                  }}
                  onDropEventOnDate={(id, s, e, dk) =>
                    void handleDropEventOnDate(id, s, e, dk)
                  }
                />
              );
            })}
          </div>
        </div>
      ) : view === "week" ? (
        <div className="grid gap-3 md:grid-cols-7">
          {gridDays.map((day) => {
            const dateKey = format(day, "yyyy-MM-dd");
            const dayEvents = eventsByDateKey.get(dateKey) ?? [];
            const dayTasks = tasksByDateKey.get(dateKey) ?? [];
            const isToday = dateKey === todayKey;

            return (
              <div
                key={dateKey}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const eventId = e.dataTransfer.getData("text/event-id");
                  const origStart = e.dataTransfer.getData("text/event-start");
                  const origEnd = e.dataTransfer.getData("text/event-end") || null;
                  if (eventId && origStart) {
                    void handleDropEventOnDate(
                      eventId,
                      origStart,
                      origEnd,
                      dateKey
                    );
                  }
                }}
                className={cn(
                  "min-h-64 rounded-xl border border-border bg-card p-2.5 space-y-2",
                  isToday && "border-primary/60 bg-primary/5"
                )}
              >
                <div className="flex items-center justify-between border-b border-border pb-1.5">
                  <span className="text-xs font-semibold">
                    {format(day, "EEE d")}
                  </span>
                  <button
                    type="button"
                    aria-label={`Add event on ${dateKey}`}
                    onClick={() => {
                      setEditingEvent(null);
                      setDefaultDateKey(dateKey);
                      setModalOpen(true);
                    }}
                    className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  {dayEvents.map((ev) => (
                    <div key={ev.occurrence_id} className="space-y-1">
                      <EventChip
                        event={ev}
                        timezone={profile.timezone}
                        timeFormat={settings.time_format}
                        categoryColor={
                          ev.category_id
                            ? categoryMap.get(ev.category_id)?.color
                            : undefined
                        }
                        onClick={(item) => {
                          setEditingEvent(item);
                          setModalOpen(true);
                        }}
                      />
                      {!ev.all_day ? (
                        <div className="flex justify-end gap-1 text-[10px] text-muted-foreground">
                          <button
                            type="button"
                            onClick={() => void handleResizeDuration(ev, -30)}
                            className="rounded border px-1 hover:bg-muted cursor-pointer"
                          >
                            -30m
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleResizeDuration(ev, 30)}
                            className="rounded border px-1 hover:bg-muted cursor-pointer"
                          >
                            +30m
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                  {dayTasks.map((t) => (
                    <div
                      key={t.id}
                      className="truncate rounded border border-dashed border-border px-1.5 py-0.5 text-[11px] text-muted-foreground"
                    >
                      Task: {t.title}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : view === "day" ? (
        <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              Schedule for {format(anchorDate, "EEEE, MMM d")}
            </h3>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setEditingEvent(null);
                setDefaultDateKey(format(anchorDate, "yyyy-MM-dd"));
                setModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add event
            </Button>
          </div>
          {(() => {
            const dk = format(anchorDate, "yyyy-MM-dd");
            const dayEvents = eventsByDateKey.get(dk) ?? [];
            const dayTasks = tasksByDateKey.get(dk) ?? [];
            if (dayEvents.length === 0 && dayTasks.length === 0) {
              return (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No events or deadlines scheduled for this day.
                </p>
              );
            }
            return (
              <div className="space-y-2">
                {dayEvents.map((ev) => (
                  <div
                    key={ev.occurrence_id}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex-1">
                      <EventChip
                        event={ev}
                        timezone={profile.timezone}
                        timeFormat={settings.time_format}
                        categoryColor={
                          ev.category_id
                            ? categoryMap.get(ev.category_id)?.color
                            : undefined
                        }
                        onClick={(item) => {
                          setEditingEvent(item);
                          setModalOpen(true);
                        }}
                      />
                    </div>
                    {!ev.all_day ? (
                      <div className="flex gap-1 text-xs">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleResizeDuration(ev, -30)}
                        >
                          -30m
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleResizeDuration(ev, 30)}
                        >
                          +30m
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))}
                {dayTasks.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-lg border border-dashed border-border p-2.5 text-xs"
                  >
                    <span className="font-medium">Task due:</span> {t.title}
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      ) : (
        /* Agenda view */
        <div className="space-y-3">
          {gridDays.map((day) => {
            const dk = format(day, "yyyy-MM-dd");
            const dayEvents = eventsByDateKey.get(dk) ?? [];
            const dayTasks = tasksByDateKey.get(dk) ?? [];
            if (dayEvents.length === 0 && dayTasks.length === 0) return null;

            return (
              <div
                key={dk}
                className="rounded-xl border border-border bg-card p-4 space-y-2"
              >
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {format(day, "EEEE, MMM d")}
                </h3>
                {dayEvents.map((ev) => (
                  <EventChip
                    key={ev.occurrence_id}
                    event={ev}
                    timezone={profile.timezone}
                    timeFormat={settings.time_format}
                    categoryColor={
                      ev.category_id
                        ? categoryMap.get(ev.category_id)?.color
                        : undefined
                    }
                    onClick={(item) => {
                      setEditingEvent(item);
                      setModalOpen(true);
                    }}
                  />
                ))}
                {dayTasks.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-lg border border-dashed border-border px-3 py-1.5 text-xs"
                  >
                    Task due: <span className="font-medium">{t.title}</span>
                  </div>
                ))}
              </div>
            );
          })}
          {visibleEvents.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-xs text-muted-foreground">
              No events in the next 14 days.
            </p>
          ) : null}
        </div>
      )}

      {modalOpen ? (
        <EventModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          timezone={profile.timezone}
          categories={categories}
          editingEvent={editingEvent}
          defaultDateKey={defaultDateKey}
        />
      ) : null}
    </div>
  );
}

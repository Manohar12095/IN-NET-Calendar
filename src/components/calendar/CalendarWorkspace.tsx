"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  startOfYear,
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
  Globe,
  Plus,
  Printer,
  Search,
} from "lucide-react";
import {
  useCategoriesQuery,
  useCreateCategoryMutation,
  useCreateEventMutation,
  useEventsQuery,
  useTasksQuery,
  useUpdateEventMutation,
} from "@/hooks/use-planning-queries";
import type { PersonalizedGlobalOccurrence } from "@/lib/global-calendar/personalization";
import type { ExpandedEventOccurrence } from "@/lib/planning-operations";
import type { FreeSlot } from "@/lib/engines/free-slots";
import type {
  DefaultViewSetting,
  ProfileRow,
  SettingsRow,
  WeekStartSetting,
} from "@/types/database";
import {
  CalendarParityControls,
  type UserCalendarItem,
} from "@/components/calendar/CalendarParityPanels";
import { CalendarCell } from "@/components/calendar/CalendarCell";
import { EventChip } from "@/components/calendar/EventChip";
import { EventModal } from "@/components/calendar/EventModal";
import { useLanguage } from "@/components/providers/LanguageProvider";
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

const VIEW_ORDER: DefaultViewSetting[] = [
  "day",
  "work_week",
  "week",
  "month",
  "year",
  "agenda",
  "schedule",
  "list",
  "custom_range",
];

interface CalendarWorkspaceProps {
  profile: ProfileRow;
  settings: SettingsRow;
}

export function CalendarWorkspace({
  profile,
  settings,
}: CalendarWorkspaceProps) {
  const { t } = useLanguage();
  const [view, setView] = useState<DefaultViewSetting>(settings.default_view);
  const [anchorDate, setAnchorDate] = useState<Date>(() => {
    const ymd = formatInTimeZone(new Date(), profile.timezone, "yyyy-MM-dd");
    return new Date(`${ymd}T12:00:00`);
  });
  const [customStart, setCustomStart] = useState(() =>
    format(new Date(), "yyyy-MM-dd")
  );
  const [customEnd, setCustomEnd] = useState(() =>
    format(addDays(new Date(), 10), "yyyy-MM-dd")
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [searchFilter, setSearchFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] =
    useState<ExpandedEventOccurrence | null>(null);
  const [defaultDateKey, setDefaultDateKey] = useState<string | undefined>();

  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState("#6366f1");
  const [showCategoryCreator, setShowCategoryCreator] = useState(false);

  const [freeSlots, setFreeSlots] = useState<FreeSlot[] | null>(null);
  const [slotDuration, setSlotDuration] = useState(60);

  const qc = useQueryClient();
  const [userCalendars, setUserCalendars] = useState<UserCalendarItem[]>([]);
  const [selectedGlobalEvent, setSelectedGlobalEvent] =
    useState<PersonalizedGlobalOccurrence | null>(null);
  const [globalNoteDraft, setGlobalNoteDraft] = useState("");

  const weekStartsOn = WEEK_STARTS_ON[settings.week_start];
  const todayKey = formatInTimeZone(new Date(), profile.timezone, "yyyy-MM-dd");

  const { rangeStartIso, rangeEndIso, gridDays } = useMemo(() => {
    if (view === "month") {
      const mStart = startOfWeek(startOfMonth(anchorDate), { weekStartsOn });
      const mEnd = endOfWeek(endOfMonth(anchorDate), { weekStartsOn });
      const days: Date[] = [];
      for (let d = mStart; d <= mEnd; d = addDays(d, 1)) days.push(d);
      return {
        rangeStartIso: fromZonedTime(`${format(mStart, "yyyy-MM-dd")} 00:00:00`, profile.timezone).toISOString(),
        rangeEndIso: fromZonedTime(`${format(mEnd, "yyyy-MM-dd")} 23:59:59`, profile.timezone).toISOString(),
        gridDays: days,
      };
    }

    if (view === "work_week") {
      const wStart = startOfWeek(anchorDate, { weekStartsOn: 1 });
      const days = Array.from({ length: 5 }, (_, i) => addDays(wStart, i));
      return {
        rangeStartIso: fromZonedTime(`${format(days[0]!, "yyyy-MM-dd")} 00:00:00`, profile.timezone).toISOString(),
        rangeEndIso: fromZonedTime(`${format(days[4]!, "yyyy-MM-dd")} 23:59:59`, profile.timezone).toISOString(),
        gridDays: days,
      };
    }

    if (view === "week" || view === "schedule") {
      const wStart = startOfWeek(anchorDate, { weekStartsOn });
      const wEnd = endOfWeek(anchorDate, { weekStartsOn });
      const days: Date[] = [];
      for (let d = wStart; d <= wEnd; d = addDays(d, 1)) days.push(d);
      return {
        rangeStartIso: fromZonedTime(`${format(wStart, "yyyy-MM-dd")} 00:00:00`, profile.timezone).toISOString(),
        rangeEndIso: fromZonedTime(`${format(wEnd, "yyyy-MM-dd")} 23:59:59`, profile.timezone).toISOString(),
        gridDays: days,
      };
    }

    if (view === "day") {
      const ymd = format(anchorDate, "yyyy-MM-dd");
      return {
        rangeStartIso: fromZonedTime(`${ymd} 00:00:00`, profile.timezone).toISOString(),
        rangeEndIso: fromZonedTime(`${ymd} 23:59:59`, profile.timezone).toISOString(),
        gridDays: [anchorDate],
      };
    }

    if (view === "year") {
      const yStart = startOfYear(anchorDate);
      const yEnd = endOfYear(anchorDate);
      return {
        rangeStartIso: fromZonedTime(`${format(yStart, "yyyy-MM-dd")} 00:00:00`, profile.timezone).toISOString(),
        rangeEndIso: fromZonedTime(`${format(yEnd, "yyyy-MM-dd")} 23:59:59`, profile.timezone).toISOString(),
        gridDays: [anchorDate],
      };
    }

    if (view === "custom_range") {
      const sDt = new Date(`${customStart}T12:00:00`);
      const eDt = new Date(`${customEnd}T12:00:00`);
      const days: Date[] = [];
      if (!Number.isNaN(sDt.getTime()) && !Number.isNaN(eDt.getTime()) && sDt <= eDt) {
        for (let d = sDt; d <= eDt && days.length < 62; d = addDays(d, 1)) days.push(d);
      }
      return {
        rangeStartIso: fromZonedTime(`${customStart} 00:00:00`, profile.timezone).toISOString(),
        rangeEndIso: fromZonedTime(`${customEnd} 23:59:59`, profile.timezone).toISOString(),
        gridDays: days,
      };
    }

    // Agenda & List: 14 days forward
    const endAgenda = addDays(anchorDate, 14);
    return {
      rangeStartIso: fromZonedTime(`${format(anchorDate, "yyyy-MM-dd")} 00:00:00`, profile.timezone).toISOString(),
      rangeEndIso: fromZonedTime(`${format(endAgenda, "yyyy-MM-dd")} 23:59:59`, profile.timezone).toISOString(),
      gridDays: Array.from({ length: 15 }, (_, i) => addDays(anchorDate, i)),
    };
  }, [anchorDate, customEnd, customStart, profile.timezone, view, weekStartsOn]);

  const categoriesQuery = useCategoriesQuery();
  const eventsQuery = useEventsQuery({
    rangeStart: rangeStartIso,
    rangeEnd: rangeEndIso,
    categoryId: categoryFilter || undefined,
  });
  const tasksQuery = useTasksQuery({ limit: 200 } as never);
  const createCategory = useCreateCategoryMutation();
  const createEvent = useCreateEventMutation();
  const updateEvent = useUpdateEventMutation();

  const refreshCalendars = useCallback(async () => {
    const res = await fetch("/api/calendars");
    if (res.ok) {
      const json = await res.json();
      setUserCalendars(json.calendars ?? []);
    }
  }, []);

  const globalEventsQuery = useQuery({
    queryKey: ["global-events", rangeStartIso.slice(0, 10), rangeEndIso.slice(0, 10)],
    queryFn: async () => {
      const s = rangeStartIso.slice(0, 10);
      const e = rangeEndIso.slice(0, 10);
      const res = await fetch(`/api/global-events?start=${s}&end=${e}`);
      if (!res.ok) return [] as PersonalizedGlobalOccurrence[];
      const json = (await res.json()) as {
        occurrences?: PersonalizedGlobalOccurrence[];
      };
      return json.occurrences ?? [];
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  const globalEvents = useMemo(
    () => globalEventsQuery.data ?? [],
    [globalEventsQuery.data]
  );

  const refreshGlobalEvents = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: ["global-events"] });
  }, [qc]);

  useEffect(() => {
    void refreshCalendars();
  }, [refreshCalendars]);

  useEffect(() => {
    setGlobalNoteDraft(selectedGlobalEvent?.personalNote ?? "");
  }, [selectedGlobalEvent]);

  // Keyboard shortcuts (N = New Event, T = Today)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        setEditingEvent(null);
        setDefaultDateKey(format(anchorDate, "yyyy-MM-dd"));
        setModalOpen(true);
      } else if (e.key.toLowerCase() === "t") {
        e.preventDefault();
        setAnchorDate(new Date(`${todayKey}T12:00:00`));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [anchorDate, todayKey]);

  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const hiddenCalIds = useMemo(
    () => new Set(userCalendars.filter((c) => !c.is_visible).map((c) => c.id)),
    [userCalendars]
  );

  const visibleEvents = useMemo(() => {
    const qLower = searchFilter.trim().toLowerCase();
    return (eventsQuery.data ?? []).filter((ev) => {
      if (ev.calendar_id && hiddenCalIds.has(ev.calendar_id)) return false;
      if (ev.category_id) {
        const cat = categoryMap.get(ev.category_id);
        if (cat && !cat.visible) return false;
      }
      if (qLower) {
        const hay = `${ev.title} ${ev.location ?? ""} ${ev.description ?? ""}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [eventsQuery.data, hiddenCalIds, categoryMap, searchFilter]);

  const conflictCount = visibleEvents.filter((e) => e.has_conflict).length;

  const eventsByDateKey = useMemo(() => {
    const map = new Map<string, ExpandedEventOccurrence[]>();
    for (const ev of visibleEvents) {
      const key = formatInTimeZone(new Date(ev.start_at), profile.timezone, "yyyy-MM-dd");
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [visibleEvents, profile.timezone]);

  const globalByDateKey = useMemo(() => {
    const map = new Map<string, PersonalizedGlobalOccurrence[]>();
    const qLower = searchFilter.trim().toLowerCase();
    for (const ge of globalEvents) {
      if (qLower && !ge.canonicalName.toLowerCase().includes(qLower)) continue;
      const list = map.get(ge.startDate) ?? [];
      list.push(ge);
      map.set(ge.startDate, list);
    }
    return map;
  }, [globalEvents, searchFilter]);

  const tasksData = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const tasksByDateKey = useMemo(() => {
    const map = new Map<string, typeof tasksData>();
    for (const t of tasksData) {
      if (!t.due_at || t.status === "completed") continue;
      const key = formatInTimeZone(new Date(t.due_at), profile.timezone, "yyyy-MM-dd");
      const list = map.get(key) ?? [];
      list.push(t);
      map.set(key, list);
    }
    return map;
  }, [tasksData, profile.timezone]);

  function navigateStep(dir: -1 | 1): void {
    if (view === "year") {
      setAnchorDate((d) => (dir === 1 ? addMonths(d, 12) : subMonths(d, 12)));
    } else if (view === "month") {
      setAnchorDate((d) => (dir === 1 ? addMonths(d, 1) : subMonths(d, 1)));
    } else if (view === "week" || view === "work_week" || view === "schedule") {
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
    const origTime = formatInTimeZone(new Date(origStartIso), profile.timezone, "HH:mm:ss");
    const nextStart = fromZonedTime(`${targetDateKey} ${origTime}`, profile.timezone);
    const durationMs = origEndIso
      ? new Date(origEndIso).getTime() - new Date(origStartIso).getTime()
      : 0;
    const nextEnd =
      origEndIso !== null
        ? new Date(nextStart.getTime() + durationMs).toISOString()
        : null;

    await updateEvent.mutateAsync({
      id: eventId,
      data: { start_at: nextStart.toISOString(), end_at: nextEnd },
    });
  }

  async function handleResizeDuration(ev: ExpandedEventOccurrence, deltaMinutes: number): Promise<void> {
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

  const VIEW_LABELS: Record<DefaultViewSetting, string> = {
    day: t.calendar.day,
    work_week: t.calendar.workWeek,
    week: t.calendar.week,
    month: t.calendar.month,
    year: t.calendar.year,
    agenda: t.calendar.agenda,
    schedule: t.calendar.schedule,
    list: t.calendar.list,
    custom_range: t.calendar.customRange,
  };

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Previous period" onClick={() => navigateStep(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={jumpToToday}>
            {t.calendar.today}
          </Button>
          <Button variant="outline" size="icon" aria-label="Next period" onClick={() => navigateStep(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>

          <h2 className="ml-1 text-lg font-semibold tracking-tight">
            {view === "day"
              ? format(anchorDate, "EEE, MMM d, yyyy")
              : view === "year"
                ? format(anchorDate, "yyyy")
                : format(anchorDate, "MMMM yyyy")}
          </h2>

          <Input
            type="month"
            aria-label="Jump to month"
            value={format(anchorDate, "yyyy-MM")}
            onChange={(e) => {
              if (e.target.value) setAnchorDate(new Date(`${e.target.value}-01T12:00:00`));
            }}
            className="h-8 w-36 text-xs"
          />

          <div className="relative">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
            <Input
              placeholder="Filter calendar..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="h-8 w-40 pl-7 text-xs"
            />
          </div>

          {conflictCount > 0 ? (
            <Badge variant="destructive" className="gap-1">
              <AlertTriangle className="h-3 w-3" />
              {conflictCount} conflict{conflictCount > 1 ? "s" : ""}
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap rounded-lg border border-border bg-muted/60 p-0.5 text-xs">
            {VIEW_ORDER.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={cn(
                  "rounded-md px-2 py-1 font-medium transition-colors cursor-pointer",
                  view === v
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {VIEW_LABELS[v]}
              </button>
            ))}
          </div>

          <Button variant="outline" size="sm" onClick={() => void handleFindFreeSlots()}>
            <Clock className="h-3.5 w-3.5" />
            Find free slots
          </Button>

          <Button variant="outline" size="icon" title="Print calendar" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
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
            {t.calendar.newEvent}
          </Button>
        </div>
      </div>

      {/* Multi-Calendar, NLP Quick Add, Scheduling Assistant, Booking Links, ICS Import */}
      <CalendarParityControls
        calendars={userCalendars}
        onRefreshCalendars={refreshCalendars}
        onQuickCreateNatural={async (parsed) => {
          await createEvent.mutateAsync({
            title: parsed.title,
            start_at: parsed.startIso,
            end_at: parsed.endIso,
            all_day: false,
            timezone: profile.timezone,
          });
        }}
      />

      {/* Legend + Category Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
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
              onClick={() => setCategoryFilter((prev) => (prev === cat.id ? "" : cat.id))}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium cursor-pointer",
                categoryFilter === cat.id
                  ? "border-primary bg-primary/15 text-foreground"
                  : "border-border bg-card text-muted-foreground"
              )}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.color }} />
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

        {/* 5-Layer Visual Legend */}
        <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-indigo-500" />Personal</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" />Global Holiday</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" />Regional Festival</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-cyan-500" />Observance</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />Synced</span>
        </div>
      </div>

      {showCategoryCreator ? (
        <form onSubmit={handleAddCategory} className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
          <Input placeholder="Category name (e.g., College)" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} className="w-52" />
          <Input type="color" value={newCatColor} onChange={(e) => setNewCatColor(e.target.value)} className="h-9 w-14 p-1" />
          <Button type="submit" size="sm">Save category</Button>
        </form>
      ) : null}

      {view === "custom_range" ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 text-xs">
          <span>Custom range:</span>
          <Input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="w-40 h-8 text-xs" />
          <span>to</span>
          <Input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="w-40 h-8 text-xs" />
        </div>
      ) : null}

      {freeSlots ? (
        <div className="rounded-xl border border-primary/40 bg-primary/5 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">Open {slotDuration}-minute slots in current view</p>
            <div className="flex items-center gap-2">
              <select value={slotDuration} onChange={(e) => setSlotDuration(Number(e.target.value))} className="h-8 rounded border border-input bg-background px-2 text-xs">
                <option value={30}>30m</option>
                <option value={60}>60m</option>
                <option value={90}>90m</option>
                <option value={120}>120m</option>
              </select>
              <Button size="sm" variant="outline" onClick={() => void handleFindFreeSlots()}>Refresh</Button>
              <Button size="sm" variant="ghost" onClick={() => setFreeSlots(null)}>Close</Button>
            </div>
          </div>
          {freeSlots.length === 0 ? (
            <p className="text-xs text-muted-foreground">No free slots of that length in this range.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {freeSlots.slice(0, 8).map((slot) => (
                <button
                  key={slot.startUtc}
                  type="button"
                  onClick={() => {
                    setEditingEvent(null);
                    setDefaultDateKey(formatInTimeZone(new Date(slot.startUtc), profile.timezone, "yyyy-MM-dd"));
                    setModalOpen(true);
                  }}
                  className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs hover:border-primary cursor-pointer"
                >
                  {formatInTimeZone(new Date(slot.startUtc), profile.timezone, "EEE MMM d, HH:mm")} – {formatInTimeZone(new Date(slot.endUtc), profile.timezone, "HH:mm")}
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
              <div key={dayName} className="py-2">{dayName}</div>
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
                  globalEvents={globalByDateKey.get(dateKey) ?? []}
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
                  onSelectGlobalEvent={(ge) => setSelectedGlobalEvent(ge)}
                  onDropEventOnDate={(id, s, e, dk) => void handleDropEventOnDate(id, s, e, dk)}
                />
              );
            })}
          </div>
        </div>
      ) : view === "week" || view === "work_week" || view === "schedule" ? (
        <div className={cn("grid gap-3", view === "work_week" ? "md:grid-cols-5" : "md:grid-cols-7")}>
          {gridDays.map((day) => {
            const dateKey = format(day, "yyyy-MM-dd");
            const dayEvents = eventsByDateKey.get(dateKey) ?? [];
            const dayGlobals = globalByDateKey.get(dateKey) ?? [];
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
                  if (eventId && origStart) void handleDropEventOnDate(eventId, origStart, origEnd, dateKey);
                }}
                className={cn(
                  "min-h-64 rounded-xl border border-border bg-card p-2.5 space-y-2",
                  isToday && "border-primary/60 bg-primary/5"
                )}
              >
                <div className="flex items-center justify-between border-b border-border pb-1.5">
                  <span className="text-xs font-semibold">{format(day, "EEE d")}</span>
                  <button
                    type="button"
                    aria-label={`Add event on ${dateKey}`}
                    onClick={() => {
                      setEditingEvent(null);
                      setDefaultDateKey(dateKey);
                      setModalOpen(true);
                    }}
                    className="rounded p-0.5 text-muted-foreground hover:bg-muted cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="space-y-1.5">
                  {dayGlobals.map((ge) => (
                    <button
                      key={ge.instanceId}
                      type="button"
                      onClick={() => setSelectedGlobalEvent(ge)}
                      className="w-full truncate rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-1 text-left text-[10px] font-medium"
                    >
                      {ge.canonicalName}
                    </button>
                  ))}
                  {dayEvents.map((ev) => (
                    <div key={ev.occurrence_id} className="space-y-1">
                      <EventChip
                        event={ev}
                        timezone={profile.timezone}
                        timeFormat={settings.time_format}
                        categoryColor={ev.category_id ? categoryMap.get(ev.category_id)?.color : undefined}
                        onClick={(item) => {
                          setEditingEvent(item);
                          setModalOpen(true);
                        }}
                      />
                      {!ev.all_day ? (
                        <div className="flex justify-end gap-1 text-[10px] text-muted-foreground">
                          <button type="button" onClick={() => void handleResizeDuration(ev, -30)} className="rounded border px-1 hover:bg-muted cursor-pointer">-30m</button>
                          <button type="button" onClick={() => void handleResizeDuration(ev, 30)} className="rounded border px-1 hover:bg-muted cursor-pointer">+30m</button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                  {dayTasks.map((t) => (
                    <div key={t.id} className="truncate rounded border border-dashed border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">
                      Task: {t.title}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : view === "year" ? (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 12 }, (_, mIdx) => {
            const monthDate = new Date(anchorDate.getFullYear(), mIdx, 1, 12);
            const mPrefix = format(monthDate, "yyyy-MM");
            const monthPersonal = visibleEvents.filter(
              (ev) => formatInTimeZone(new Date(ev.start_at), profile.timezone, "yyyy-MM") === mPrefix
            );
            const monthGlobal = globalEvents.filter((ge) => ge.startDate.startsWith(mPrefix));
            return (
              <div
                key={mIdx}
                className="rounded-xl border border-border bg-card p-3 space-y-2 hover:border-primary/50 cursor-pointer"
                onClick={() => {
                  setAnchorDate(monthDate);
                  setView("month");
                }}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">{format(monthDate, "MMMM yyyy")}</h3>
                  <Badge variant="outline" className="text-[10px]">
                    {monthPersonal.length} personal · {monthGlobal.length} global
                  </Badge>
                </div>
                <div className="space-y-1">
                  {monthGlobal.slice(0, 3).map((g) => (
                    <p key={g.instanceId} className="truncate text-[11px] text-amber-600 dark:text-amber-300">
                      {g.startDate.slice(8)}: {g.canonicalName}
                    </p>
                  ))}
                  {monthPersonal.slice(0, 2).map((p) => (
                    <p key={p.occurrence_id} className="truncate text-[11px] text-primary">
                      {formatInTimeZone(new Date(p.start_at), profile.timezone, "dd")}: {p.title}
                    </p>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : view === "list" ? (
        <div className="rounded-2xl border border-border bg-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-muted-foreground">
              <tr>
                <th className="p-3">Date / Time</th>
                <th className="p-3">Event</th>
                <th className="p-3">Layer / Source</th>
                <th className="p-3">Location / Link</th>
                <th className="p-3">Availability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visibleEvents.map((ev) => (
                <tr
                  key={ev.occurrence_id}
                  onClick={() => {
                    setEditingEvent(ev);
                    setModalOpen(true);
                  }}
                  className="hover:bg-muted/30 cursor-pointer"
                >
                  <td className="p-3 tabular-nums">
                    {formatInTimeZone(new Date(ev.start_at), profile.timezone, "MMM d, yyyy HH:mm")}
                  </td>
                  <td className="p-3 font-medium">{ev.title}</td>
                  <td className="p-3">
                    <Badge variant="outline" className="text-[10px]">
                      {ev.source_provider ?? "personal"}
                    </Badge>
                  </td>
                  <td className="p-3 text-muted-foreground">{ev.location || ev.meeting_link || "—"}</td>
                  <td className="p-3 capitalize">{ev.availability ?? "busy"}</td>
                </tr>
              ))}
              {globalEvents.map((ge) => (
                <tr
                  key={ge.instanceId}
                  onClick={() => setSelectedGlobalEvent(ge)}
                  className="hover:bg-muted/30 cursor-pointer"
                >
                  <td className="p-3 tabular-nums">{ge.startDate}</td>
                  <td className="p-3 font-medium">{ge.canonicalName}</td>
                  <td className="p-3">
                    <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px]">
                      {ge.sourceLocationLabel}
                    </Badge>
                  </td>
                  <td className="p-3 text-muted-foreground">{ge.districtOrCounty || ge.stateOrProvince || ge.countryCode || "Global"}</td>
                  <td className="p-3">{ge.calendarSystem}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : view === "day" ? (
        <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Schedule for {format(anchorDate, "EEEE, MMM d")}</h3>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setEditingEvent(null);
                setDefaultDateKey(format(anchorDate, "yyyy-MM-dd"));
                setModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add event
            </Button>
          </div>
          {(() => {
            const dk = format(anchorDate, "yyyy-MM-dd");
            const dayEvents = eventsByDateKey.get(dk) ?? [];
            const dayGlobals = globalByDateKey.get(dk) ?? [];
            const dayTasks = tasksByDateKey.get(dk) ?? [];
            if (dayEvents.length === 0 && dayTasks.length === 0 && dayGlobals.length === 0) {
              return (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No events or deadlines scheduled for this day.
                </p>
              );
            }
            return (
              <div className="space-y-2">
                {dayGlobals.map((ge) => (
                  <button
                    key={ge.instanceId}
                    type="button"
                    onClick={() => setSelectedGlobalEvent(ge)}
                    className="w-full rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-left text-xs"
                  >
                    <Globe className="inline h-3.5 w-3.5 mr-1.5" />
                    <strong>{ge.canonicalName}</strong> — {ge.sourceLocationLabel} ({ge.calendarSystem})
                  </button>
                ))}
                {dayEvents.map((ev) => (
                  <div key={ev.occurrence_id} className="flex items-center justify-between gap-2">
                    <div className="flex-1">
                      <EventChip
                        event={ev}
                        timezone={profile.timezone}
                        timeFormat={settings.time_format}
                        categoryColor={ev.category_id ? categoryMap.get(ev.category_id)?.color : undefined}
                        onClick={(item) => {
                          setEditingEvent(item);
                          setModalOpen(true);
                        }}
                      />
                    </div>
                    {!ev.all_day ? (
                      <div className="flex gap-1 text-xs">
                        <Button size="sm" variant="outline" onClick={() => void handleResizeDuration(ev, -30)}>-30m</Button>
                        <Button size="sm" variant="outline" onClick={() => void handleResizeDuration(ev, 30)}>+30m</Button>
                      </div>
                    ) : null}
                  </div>
                ))}
                {dayTasks.map((t) => (
                  <div key={t.id} className="rounded-lg border border-dashed border-border p-2.5 text-xs">
                    <span className="font-medium">Task due:</span> {t.title}
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      ) : (
        /* Agenda & Custom Range views */
        <div className="space-y-3">
          {gridDays.map((day) => {
            const dk = format(day, "yyyy-MM-dd");
            const dayEvents = eventsByDateKey.get(dk) ?? [];
            const dayGlobals = globalByDateKey.get(dk) ?? [];
            const dayTasks = tasksByDateKey.get(dk) ?? [];
            if (dayEvents.length === 0 && dayTasks.length === 0 && dayGlobals.length === 0) return null;

            return (
              <div key={dk} className="rounded-xl border border-border bg-card p-4 space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {format(day, "EEEE, MMM d")}
                </h3>
                {dayGlobals.map((ge) => (
                  <button
                    key={ge.instanceId}
                    type="button"
                    onClick={() => setSelectedGlobalEvent(ge)}
                    className="w-full rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-left text-xs"
                  >
                    <Globe className="inline h-3.5 w-3.5 mr-1" />
                    <strong>{ge.canonicalName}</strong> ({ge.sourceLocationLabel})
                  </button>
                ))}
                {dayEvents.map((ev) => (
                  <EventChip
                    key={ev.occurrence_id}
                    event={ev}
                    timezone={profile.timezone}
                    timeFormat={settings.time_format}
                    categoryColor={ev.category_id ? categoryMap.get(ev.category_id)?.color : undefined}
                    onClick={(item) => {
                      setEditingEvent(item);
                      setModalOpen(true);
                    }}
                  />
                ))}
                {dayTasks.map((t) => (
                  <div key={t.id} className="rounded-lg border border-dashed border-border px-3 py-1.5 text-xs">
                    Task due: <span className="font-medium">{t.title}</span>
                  </div>
                ))}
              </div>
            );
          })}
          {visibleEvents.length === 0 && globalEvents.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-xs text-muted-foreground">
              No events in this date window.
            </p>
          ) : null}
        </div>
      )}

      {/* Global Holiday / Festival Quick-Inspect & Personal Reminder Creator */}
      {selectedGlobalEvent ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Badge className="mb-1 text-[10px]">{selectedGlobalEvent.sourceLocationLabel}</Badge>
                <h3 className="text-lg font-semibold">{selectedGlobalEvent.canonicalName}</h3>
                <p className="text-xs text-muted-foreground">
                  {selectedGlobalEvent.startDate} · {selectedGlobalEvent.calendarSystem} ({selectedGlobalEvent.confirmationStatus})
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setSelectedGlobalEvent(null)}>Close</Button>
            </div>
            {selectedGlobalEvent.description ? (
              <p className="text-xs text-muted-foreground leading-relaxed">{selectedGlobalEvent.description}</p>
            ) : null}
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-muted-foreground">
                Personal Note / Bookmark
              </label>
              <Input
                value={globalNoteDraft}
                onChange={(e) => setGlobalNoteDraft(e.target.value)}
                placeholder="Optional note for this festival or holiday..."
                className="text-xs"
              />
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  await fetch("/api/personalization", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "override_global_event",
                      global_event_id: selectedGlobalEvent.eventId,
                      is_saved: true,
                      personal_note: globalNoteDraft.trim() || null,
                    }),
                  });
                  setSelectedGlobalEvent(null);
                  await refreshGlobalEvents();
                }}
              >
                {selectedGlobalEvent.isSavedByUser ? "Update Bookmark" : "Save Bookmark"}
              </Button>
              <Button
                size="sm"
                onClick={async () => {
                  const target = selectedGlobalEvent;
                  await createEvent.mutateAsync({
                    title: `Reminder: ${target.canonicalName}`,
                    start_at: fromZonedTime(`${target.startDate} 09:00:00`, profile.timezone).toISOString(),
                    end_at: fromZonedTime(`${target.startDate} 09:30:00`, profile.timezone).toISOString(),
                    all_day: false,
                    timezone: profile.timezone,
                  });
                  setSelectedGlobalEvent(null);
                }}
              >
                Add Personal Reminder Copy
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  await fetch("/api/personalization", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "override_global_event",
                      global_event_id: selectedGlobalEvent.eventId,
                      is_hidden: true,
                    }),
                  });
                  setSelectedGlobalEvent(null);
                  await refreshGlobalEvents();
                }}
              >
                Hide This Event
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {modalOpen ? (
        <EventModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          timezone={profile.timezone}
          categories={categories}
          calendars={userCalendars}
          editingEvent={editingEvent}
          defaultDateKey={defaultDateKey}
        />
      ) : null}
    </div>
  );
}

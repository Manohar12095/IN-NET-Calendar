"use client";

import { useEffect, useState } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { BookmarkPlus, Calendar, CheckSquare, Globe, Search, Trash2 } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useCategoriesQuery,
  useDeleteTaskMutation,
  useUpdateTaskMutation,
} from "@/hooks/use-planning-queries";
import type { PersonalizedGlobalOccurrence } from "@/lib/global-calendar/personalization";
import type { EnrichedTask } from "@/lib/planning-operations";
import type {
  EventRow,
  ProfileRow,
  SavedFilterRow,
  SettingsRow,
} from "@/types/database";
import { TaskRow } from "@/components/tasks/TaskRow";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface SearchWorkspaceProps {
  profile: ProfileRow;
  settings: SettingsRow;
}

export function SearchWorkspace({ profile, settings }: SearchWorkspaceProps) {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [type, setType] = useState<"all" | "tasks" | "events">("all");
  const [urgency, setUrgency] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [filterName, setFilterName] = useState("");
  const [editingTask, setEditingTask] = useState<EnrichedTask | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(q), 200);
    return () => window.clearTimeout(t);
  }, [q]);

  const categoriesQuery = useCategoriesQuery();
  const updateTask = useUpdateTaskMutation();
  const deleteTask = useDeleteTaskMutation();

  const searchQuery = useQuery({
    queryKey: ["search", debouncedQ, type, urgency, categoryId],
    queryFn: async () => {
      const sp = new URLSearchParams({ q: debouncedQ, type });
      if (urgency) sp.set("urgency", urgency);
      if (categoryId) sp.set("category_id", categoryId);
      const res = await fetch(`/api/search?${sp.toString()}`);
      if (!res.ok) throw new Error("Search failed");
      return (await res.json()) as {
        tasks: EnrichedTask[];
        events: EventRow[];
        globalEvents?: PersonalizedGlobalOccurrence[];
      };
    },
  });

  const savedFiltersQuery = useQuery({
    queryKey: ["saved-filters"],
    queryFn: async () => {
      const res = await fetch("/api/saved-filters");
      if (!res.ok) return [];
      const data = (await res.json()) as { filters: SavedFilterRow[] };
      return data.filters;
    },
  });

  const categories = categoriesQuery.data ?? [];
  const catMap = new Map(categories.map((c) => [c.id, c]));

  async function saveCurrentFilter(): Promise<void> {
    if (!filterName.trim()) return;
    await fetch("/api/saved-filters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: filterName.trim(),
        query_json: {
          q,
          type,
          ...(urgency ? { urgency } : {}),
          ...(categoryId ? { category_id: categoryId } : {}),
        },
        is_pinned: true,
      }),
    });
    setFilterName("");
    void qc.invalidateQueries({ queryKey: ["saved-filters"] });
  }

  async function deleteSavedFilter(id: string): Promise<void> {
    await fetch(`/api/saved-filters?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
    });
    void qc.invalidateQueries({ queryKey: ["saved-filters"] });
  }

  function applySavedFilter(f: SavedFilterRow): void {
    const qj = f.query_json as Record<string, unknown>;
    setQ(typeof qj.q === "string" ? qj.q : "");
    setType(
      qj.type === "tasks" || qj.type === "events" ? qj.type : "all"
    );
    setUrgency(typeof qj.urgency === "string" ? qj.urgency : "");
    setCategoryId(typeof qj.category_id === "string" ? qj.category_id : "");
  }

  const tasks = searchQuery.data?.tasks ?? [];
  const events = searchQuery.data?.events ?? [];
  const globalEvents = searchQuery.data?.globalEvents ?? [];
  const savedFilters = savedFiltersQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">
          Global Search &amp; Saved Filters
        </h2>
        <p className="text-xs text-muted-foreground">
          Search across tasks, descriptions, notes, tags, events, and locations
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-5">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search anything..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus
          />
        </div>
        <select
          aria-label="Entity type filter"
          value={type}
          onChange={(e) =>
            setType(e.target.value as "all" | "tasks" | "events")
          }
          className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
        >
          <option value="all">Tasks &amp; Events</option>
          <option value="tasks">Tasks only</option>
          <option value="events">Events only</option>
        </select>
        <select
          aria-label="Urgency filter"
          value={urgency}
          onChange={(e) => setUrgency(e.target.value)}
          className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
        >
          <option value="">Any urgency</option>
          <option value="emergency">Emergency</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select
          aria-label="Category filter"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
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

      {/* Save custom filter */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
        <Input
          placeholder="Name this filter (e.g., Urgent College)..."
          value={filterName}
          onChange={(e) => setFilterName(e.target.value)}
          className="w-60"
        />
        <Button size="sm" variant="outline" onClick={() => void saveCurrentFilter()}>
          <BookmarkPlus className="h-3.5 w-3.5" />
          Save filter
        </Button>

        {savedFilters.map((f) => (
          <div
            key={f.id}
            className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs"
          >
            <button
              type="button"
              onClick={() => applySavedFilter(f)}
              className="font-medium hover:text-primary cursor-pointer"
            >
              {f.name}
            </button>
            <button
              type="button"
              aria-label={`Delete saved filter ${f.name}`}
              onClick={() => void deleteSavedFilter(f.id)}
              className="text-muted-foreground hover:text-destructive cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>

      {/* Grouped Results */}
      <div className="space-y-6">
        <section className="space-y-2.5">
          <div className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">Tasks ({tasks.length})</h3>
          </div>
          {tasks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-card p-5 text-xs text-muted-foreground">
              No matching tasks.
            </p>
          ) : (
            tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                timezone={profile.timezone}
                timeFormat={settings.time_format}
                category={
                  task.category_id ? catMap.get(task.category_id) : undefined
                }
                onToggleComplete={(t) =>
                  void updateTask.mutateAsync({
                    id: t.id,
                    data: {
                      status: t.status === "completed" ? "todo" : "completed",
                    },
                  })
                }
                onEdit={(t) => setEditingTask(t)}
                onDelete={(t) => void deleteTask.mutateAsync(t.id)}
              />
            ))
          )}
        </section>

        <section className="space-y-2.5">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">Events ({events.length})</h3>
          </div>
          {events.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-card p-5 text-xs text-muted-foreground">
              No matching events.
            </p>
          ) : (
            events.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium">{ev.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatInTimeZone(
                      new Date(ev.start_at),
                      profile.timezone,
                      "EEE MMM d, HH:mm"
                    )}
                    {ev.location ? ` · ${ev.location}` : ""}
                  </p>
                </div>
                {ev.rrule ? <Badge variant="outline">Recurring</Badge> : null}
              </div>
            ))
          )}
        </section>

        {globalEvents.length > 0 ? (
          <section className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-semibold">
                Global Holidays &amp; Regional Festivals ({globalEvents.length})
              </h3>
            </div>
            {globalEvents.map((ge) => (
              <div
                key={ge.instanceId}
                className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{ge.canonicalName}</p>
                  <p className="text-xs text-muted-foreground">
                    {ge.startDate} · {ge.sourceLocationLabel} · {ge.calendarSystem}
                  </p>
                </div>
                <Badge variant="outline" className="text-[10px] shrink-0">
                  {ge.confirmationStatus}
                </Badge>
              </div>
            ))}
          </section>
        ) : null}
      </div>

      {editingTask ? (
        <TaskFormModal
          open={Boolean(editingTask)}
          onClose={() => setEditingTask(null)}
          timezone={profile.timezone}
          categories={categories}
          editingTask={editingTask}
        />
      ) : null}
    </div>
  );
}

import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { z } from "zod";
import { findFreeSlots, type FreeSlot } from "@/lib/engines/free-slots";
import { searchQuerySchema } from "@/lib/schemas/search";
import {
  type ActorContext,
  type PlanningDb,
  getUserTimezone,
  recordAuditLog,
} from "@/lib/operations/audit";
import {
  getEvents,
  type ExpandedEventOccurrence,
} from "@/lib/operations/events";
import { getTasks, type EnrichedTask } from "@/lib/operations/tasks";
import {
  queryPersonalizedGlobalOccurrences,
  type PersonalizedGlobalOccurrence,
} from "@/lib/global-calendar/personalization";
import type { EventRow } from "@/types/database";

const calendarInputSchema = z.object({
  range_start: z.string().datetime({ offset: true }),
  range_end: z.string().datetime({ offset: true }),
  category_id: z.string().uuid().optional(),
});

const freeSlotsInputSchema = z.object({
  range_start: z.string().datetime({ offset: true }),
  range_end: z.string().datetime({ offset: true }),
  duration_minutes: z.number().int().min(10).max(720).default(30),
  workday_start_hour: z.number().int().min(0).max(23).optional().default(8),
  workday_end_hour: z.number().int().min(1).max(24).optional().default(22),
});

export interface CalendarPayload {
  events: ExpandedEventOccurrence[];
  tasks: EnrichedTask[];
}

export async function getCalendar(
  db: PlanningDb,
  ctx: ActorContext,
  rawQuery: unknown
): Promise<CalendarPayload> {
  const query = calendarInputSchema.parse(rawQuery);
  const [events, allTasks] = await Promise.all([
    getEvents(db, ctx, query),
    getTasks(db, ctx, {
      ...(query.category_id ? { category_id: query.category_id } : {}),
      limit: 200,
    }),
  ]);

  const startMs = new Date(query.range_start).getTime();
  const endMs = new Date(query.range_end).getTime();

  const tasksInRange = allTasks.filter((t) => {
    if (!t.due_at) return false;
    const ms = new Date(t.due_at).getTime();
    return ms >= startMs && ms <= endMs;
  });

  return { events, tasks: tasksInRange };
}

export interface SearchPayload {
  tasks: EnrichedTask[];
  events: EventRow[];
  globalEvents?: PersonalizedGlobalOccurrence[];
}

export async function search(
  db: PlanningDb,
  ctx: ActorContext,
  rawQuery: unknown
): Promise<SearchPayload> {
  const query = searchQuerySchema.parse(rawQuery ?? {});
  const term = query.q.trim().toLowerCase();

  const tasksPromise =
    query.type === "events"
      ? Promise.resolve([])
      : getTasks(db, ctx, {
          status: query.status,
          urgency: query.urgency,
          category_id: query.category_id,
          search: term,
          limit: 100,
        }).then((list) =>
          list.filter((t) => {
            if (query.date_from && t.due_at && t.due_at < query.date_from) {
              return false;
            }
            if (query.date_to && t.due_at && t.due_at > query.date_to) {
              return false;
            }
            return true;
          })
        );

  const eventsPromise =
    query.type === "tasks"
      ? Promise.resolve([])
      : (async () => {
          let builder = db
            .from("events")
            .select("*")
            .eq("user_id", ctx.userId)
            .is("deleted_at", null);

          if (query.category_id) {
            builder = builder.eq("category_id", query.category_id);
          }
          if (query.date_from) {
            builder = builder.gte("start_at", query.date_from);
          }
          if (query.date_to) {
            builder = builder.lte("start_at", query.date_to);
          }

          const { data, error } = await builder
            .order("start_at", { ascending: true })
            .limit(100);
          if (error) {
            throw new Error(`Event search failed: ${error.message}`);
          }
          if (!term) return data ?? [];
          return (data ?? []).filter(
            (ev) =>
              ev.title.toLowerCase().includes(term) ||
              (ev.description ?? "").toLowerCase().includes(term) ||
              (ev.notes ?? "").toLowerCase().includes(term) ||
              (ev.location ?? "").toLowerCase().includes(term)
          );
        })();

  const globalEventsPromise =
    query.type === "tasks"
      ? Promise.resolve<PersonalizedGlobalOccurrence[]>([])
      : queryPersonalizedGlobalOccurrences({
          userId: ctx.userId,
          startDate:
            query.date_from?.slice(0, 10) ??
            new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10),
          endDate:
            query.date_to?.slice(0, 10) ??
            new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10),
          search: term || null,
          limit: 30,
        }).catch(() => [] as PersonalizedGlobalOccurrence[]);

  const [tasks, events, globalEvents] = await Promise.all([
    tasksPromise,
    eventsPromise,
    globalEventsPromise,
  ]);
  return { tasks, events, globalEvents };
}

export async function findFreeSlotsOp(
  db: PlanningDb,
  ctx: ActorContext,
  rawInput: unknown
): Promise<FreeSlot[]> {
  const input = freeSlotsInputSchema.parse(rawInput);
  const timezone = await getUserTimezone(db, ctx);
  const events = await getEvents(db, ctx, {
    range_start: input.range_start,
    range_end: input.range_end,
  });

  const busyIntervals = events
    .filter((e) => !e.all_day)
    .map((e) => ({
      startUtc: e.start_at,
      endUtc:
        e.end_at ??
        new Date(new Date(e.start_at).getTime() + 60 * 60_000).toISOString(),
    }));

  return findFreeSlots({
    busyIntervals,
    rangeStartUtc: input.range_start,
    rangeEndUtc: input.range_end,
    timezone,
    durationMinutes: input.duration_minutes,
    workdayStartHour: input.workday_start_hour,
    workdayEndHour: input.workday_end_hour,
  });
}

export interface DailySummaryPayload {
  timezone: string;
  dateKey: string;
  counters: {
    remainingToday: number;
    completedToday: number;
    overdue: number;
    highUrgency: number;
    carriedForward: number;
  };
  todayTasks: EnrichedTask[];
  overdueTasks: EnrichedTask[];
  carriedForwardTasks: EnrichedTask[];
  upcomingEvents: ExpandedEventOccurrence[];
  upcomingGlobalEvents?: PersonalizedGlobalOccurrence[];
}

export async function getDailySummary(
  db: PlanningDb,
  ctx: ActorContext,
  targetIso?: string
): Promise<DailySummaryPayload> {
  const timezone = await getUserTimezone(db, ctx);
  const reference = targetIso ? new Date(targetIso) : new Date();
  const dateKey = formatInTimeZone(reference, timezone, "yyyy-MM-dd");
  const todayStart = fromZonedTime(`${dateKey} 00:00:00`, timezone);
  const todayEnd = fromZonedTime(`${dateKey} 23:59:59`, timezone);
  const upcomingEnd = fromZonedTime(
    `${formatInTimeZone(addDays(reference, 7), timezone, "yyyy-MM-dd")} 23:59:59`,
    timezone
  );

  const upcomingEndDateKey = formatInTimeZone(
    addDays(reference, 7),
    timezone,
    "yyyy-MM-dd"
  );

  const [allTasks, upcomingEvents, upcomingGlobalEvents] = await Promise.all([
    getTasks(db, ctx, { limit: 200 }),
    getEvents(db, ctx, {
      range_start: todayStart.toISOString(),
      range_end: upcomingEnd.toISOString(),
    }),
    queryPersonalizedGlobalOccurrences({
      userId: ctx.userId,
      startDate: dateKey,
      endDate: upcomingEndDateKey,
      limit: 20,
    }).catch(() => [] as PersonalizedGlobalOccurrence[]),
  ]);

  const todayStartMs = todayStart.getTime();
  const todayEndMs = todayEnd.getTime();

  const todayTasks: EnrichedTask[] = [];
  const overdueTasks: EnrichedTask[] = [];
  const carriedForwardTasks: EnrichedTask[] = [];
  let completedToday = 0;
  let highUrgency = 0;

  for (const task of allTasks) {
    const isCompleted = task.status === "completed";
    const isCancelled = task.status === "cancelled";

    if (
      isCompleted &&
      task.completed_at &&
      new Date(task.completed_at).getTime() >= todayStartMs &&
      new Date(task.completed_at).getTime() <= todayEndMs
    ) {
      completedToday += 1;
    }

    if (isCompleted || isCancelled) continue;

    if (
      task.effective_urgency === "emergency" ||
      task.effective_urgency === "high"
    ) {
      highUrgency += 1;
    }

    if (task.carried_count > 0) {
      carriedForwardTasks.push(task);
    }

    if (task.due_at) {
      const dueMs = new Date(task.due_at).getTime();
      if (dueMs < todayStartMs) {
        overdueTasks.push(task);
      } else if (dueMs >= todayStartMs && dueMs <= todayEndMs) {
        todayTasks.push(task);
      }
    }
  }

  return {
    timezone,
    dateKey,
    counters: {
      remainingToday: todayTasks.length,
      completedToday,
      overdue: overdueTasks.length,
      highUrgency,
      carriedForward: carriedForwardTasks.length,
    },
    todayTasks,
    overdueTasks,
    carriedForwardTasks,
    upcomingEvents,
    upcomingGlobalEvents,
  };
}

export async function undoAuditAction(
  db: PlanningDb,
  ctx: ActorContext,
  auditLogId: string
): Promise<{ undone: boolean; entityType: string; entityId: string }> {
  const { data: log, error } = await db
    .from("audit_log")
    .select("*")
    .eq("id", auditLogId)
    .eq("user_id", ctx.userId)
    .maybeSingle();

  if (error || !log) {
    throw new Error("Audit log entry not found");
  }

  const table =
    log.entity_type === "task"
      ? "tasks"
      : log.entity_type === "event"
        ? "events"
        : log.entity_type === "reminder"
          ? "reminders"
          : null;

  if (!table) {
    throw new Error(`Undo not supported for entity type ${log.entity_type}`);
  }

  if (log.action === "create") {
    const { error: delErr } = await db
      .from(table)
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", log.entity_id)
      .eq("user_id", ctx.userId);
    if (delErr) throw new Error(delErr.message);
  } else if (log.action === "delete") {
    const { error: resErr } = await db
      .from(table)
      .update({ deleted_at: null })
      .eq("id", log.entity_id)
      .eq("user_id", ctx.userId);
    if (resErr) throw new Error(resErr.message);
  } else if (
    (log.action === "update" || log.action === "complete") &&
    log.before &&
    typeof log.before === "object"
  ) {
    const snapshot = { ...(log.before as Record<string, unknown>) };
    delete snapshot.id;
    delete snapshot.user_id;
    delete snapshot.created_at;
    delete snapshot.updated_at;

    const { error: updErr } = await db
      .from(table)
      .update(snapshot as never)
      .eq("id", log.entity_id)
      .eq("user_id", ctx.userId);
    if (updErr) throw new Error(updErr.message);
  } else {
    throw new Error(`Cannot undo action ${log.action}`);
  }

  await recordAuditLog(ctx, {
    entityType: log.entity_type as "task" | "event" | "reminder",
    entityId: log.entity_id,
    action: "undo",
    before: log.after as Record<string, unknown> | null,
    after: log.before as Record<string, unknown> | null,
  });

  return {
    undone: true,
    entityType: log.entity_type,
    entityId: log.entity_id,
  };
}

import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import {
  DEFAULT_URGENCY_THRESHOLDS,
  URGENCY_ORDER,
  computeDynamicUrgency,
} from "@/lib/engines/urgency";
import {
  createTaskSchema,
  taskQuerySchema,
  updateTaskSchema,
} from "@/lib/schemas/task";
import {
  type ActorContext,
  type PlanningDb,
  getUserTimezone,
  recordAuditLog,
} from "@/lib/operations/audit";
import type {
  Json,
  TaskRow,
  UrgencyLevel,
  UrgencyThresholdsConfig,
} from "@/types/database";

export interface EnrichedTask extends TaskRow {
  effective_urgency: UrgencyLevel;
  urgency_score: number;
  urgency_reason: string;
  urgency_factors: string[];
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

async function getUserThresholds(
  db: PlanningDb,
  userId: string
): Promise<UrgencyThresholdsConfig> {
  const { data } = await db
    .from("settings")
    .select("urgency_thresholds")
    .eq("user_id", userId)
    .maybeSingle();

  const raw = data?.urgency_thresholds as
    | Partial<UrgencyThresholdsConfig>
    | undefined;
  if (
    raw &&
    typeof raw.emergencyHours === "number" &&
    typeof raw.highHours === "number" &&
    typeof raw.mediumHours === "number"
  ) {
    return {
      emergencyHours: raw.emergencyHours,
      highHours: raw.highHours,
      mediumHours: raw.mediumHours,
    };
  }
  return DEFAULT_URGENCY_THRESHOLDS;
}

export function enrichTaskWithUrgency(
  task: TaskRow,
  thresholds: UrgencyThresholdsConfig,
  now = new Date()
): EnrichedTask {
  const evalResult = computeDynamicUrgency({
    dueAt: task.due_at,
    now,
    importance: task.importance,
    carriedCount: task.carried_count,
    postponedCount: task.postponed_count ?? 0,
    status: task.status,
    currentUrgency: task.urgency,
    urgencyIsManual: task.urgency_is_manual,
    thresholds,
  });

  return {
    ...task,
    effective_urgency: evalResult.urgency,
    urgency_score: evalResult.score,
    urgency_reason: evalResult.reason,
    urgency_factors: evalResult.factors,
  };
}

export async function getTasks(
  db: PlanningDb,
  ctx: ActorContext,
  rawQuery: unknown = {}
): Promise<EnrichedTask[]> {
  const query = taskQuerySchema.parse(rawQuery ?? {});
  const [timezone, thresholds] = await Promise.all([
    getUserTimezone(db, ctx),
    getUserThresholds(db, ctx.userId),
  ]);

  const hasInMemoryFilters = Boolean(
    query.urgency || query.smart_list || (query.search && query.search.trim())
  );
  const dbLimit = hasInMemoryFilters ? Math.max(query.limit, 1000) : query.limit;

  let builder = db
    .from("tasks")
    .select("*")
    .eq("user_id", ctx.userId)
    .limit(dbLimit);

  if (query.only_deleted) {
    const cutoffIso = new Date(Date.now() - THIRTY_DAYS_MS).toISOString();
    builder = builder.not("deleted_at", "is", null).gte("deleted_at", cutoffIso);
  } else if (!query.include_deleted) {
    builder = builder.is("deleted_at", null);
  }

  if (query.status) {
    builder = builder.eq("status", query.status);
  }
  if (query.category_id) {
    builder = builder.eq("category_id", query.category_id);
  }

  const { data, error } = await builder.order("created_at", {
    ascending: false,
  });
  if (error) {
    throw new Error(`Failed to fetch tasks: ${error.message}`);
  }

  const now = new Date();
  const todayStr = formatInTimeZone(now, timezone, "yyyy-MM-dd");
  const todayStartMs = fromZonedTime(`${todayStr} 00:00:00`, timezone).getTime();
  const todayEndMs = fromZonedTime(`${todayStr} 23:59:59`, timezone).getTime();
  const weekEndStr = formatInTimeZone(addDays(now, 7), timezone, "yyyy-MM-dd");
  const weekEndMs = fromZonedTime(`${weekEndStr} 23:59:59`, timezone).getTime();

  let enriched = (data ?? []).map((t) =>
    enrichTaskWithUrgency(t, thresholds, now)
  );

  if (query.urgency) {
    enriched = enriched.filter((t) => t.effective_urgency === query.urgency);
  }

  if (query.smart_list) {
    enriched = enriched.filter((t) => {
      const dueMs = t.due_at ? new Date(t.due_at).getTime() : null;
      const isActive = t.status !== "completed" && t.status !== "cancelled";
      switch (query.smart_list) {
        case "overdue":
          return isActive && dueMs !== null && dueMs < todayStartMs;
        case "today":
          return (
            isActive &&
            dueMs !== null &&
            dueMs >= todayStartMs &&
            dueMs <= todayEndMs
          );
        case "this_week":
          return (
            isActive &&
            dueMs !== null &&
            dueMs >= todayStartMs &&
            dueMs <= weekEndMs
          );
        case "no_deadline":
          return isActive && dueMs === null;
        case "completed":
          return t.status === "completed";
      }
    });
  }

  if (query.search && query.search.trim().length > 0) {
    const q = query.search.trim().toLowerCase();
    const tagQ = q.startsWith("#") ? q.slice(1) : q;
    enriched = enriched.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.description ?? "").toLowerCase().includes(q) ||
        (tagQ.length > 0 &&
          t.tags.some((tag) => tag.toLowerCase().includes(tagQ)))
    );
  }

  enriched.sort((a, b) => {
    const uDiff =
      URGENCY_ORDER[b.effective_urgency] - URGENCY_ORDER[a.effective_urgency];
    if (uDiff !== 0) return uDiff;
    const aDue = a.due_at ? new Date(a.due_at).getTime() : Number.MAX_SAFE_INTEGER;
    const bDue = b.due_at ? new Date(b.due_at).getTime() : Number.MAX_SAFE_INTEGER;
    return aDue - bDue;
  });

  return enriched.slice(0, query.limit);
}

export async function createTask(
  db: PlanningDb,
  ctx: ActorContext,
  rawInput: unknown
): Promise<{ task: EnrichedTask; auditLogId: string | null }> {
  const input = createTaskSchema.parse(rawInput);
  const thresholds = await getUserThresholds(db, ctx.userId);
  const now = new Date();

  const initialUrgency = input.urgency_is_manual
    ? input.urgency
    : computeDynamicUrgency({
        dueAt: input.due_at ?? null,
        now,
        importance: input.importance,
        carriedCount: 0,
        postponedCount: 0,
        status: input.status,
        currentUrgency: input.urgency,
        urgencyIsManual: false,
        thresholds,
      }).urgency;

  const lifecycle: Json = [
    {
      event: "created",
      at: now.toISOString(),
      actor: ctx.actor,
    },
  ];

  const { data, error } = await db
    .from("tasks")
    .insert({
      user_id: ctx.userId,
      title: input.title,
      description: input.description ?? null,
      due_at: input.due_at ?? null,
      due_time_set: input.due_time_set,
      status: input.status,
      urgency: initialUrgency,
      urgency_is_manual: input.urgency_is_manual,
      importance: input.importance,
      category_id: input.category_id ?? null,
      estimated_minutes: input.estimated_minutes ?? null,
      parent_task_id: input.parent_task_id ?? null,
      rrule: input.rrule ?? null,
      tags: input.tags ?? [],
      depends_on: input.depends_on ?? [],
      lifecycle_history: lifecycle,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create task: ${error?.message ?? "unknown"}`);
  }

  // Default reminder preset (Phase 5 / Part 4 V1): 1 day before + on the day when due_at is set
  if (data.due_at && !data.parent_task_id) {
    const dueMs = new Date(data.due_at).getTime();
    const presets: Array<{ remind_at: string; offset_minutes: number }> = [];
    const dayBeforeMs = dueMs - 24 * 60 * 60_000;
    if (dayBeforeMs > now.getTime()) {
      presets.push({
        remind_at: new Date(dayBeforeMs).toISOString(),
        offset_minutes: 1440,
      });
    }
    if (dueMs > now.getTime()) {
      presets.push({
        remind_at: new Date(dueMs).toISOString(),
        offset_minutes: 0,
      });
    }
    if (presets.length > 0) {
      await db.from("reminders").insert(
        presets.map((p) => ({
          user_id: ctx.userId,
          task_id: data.id,
          remind_at: p.remind_at,
          offset_minutes: p.offset_minutes,
          channel: "push" as const,
          status: "pending" as const,
        }))
      );
    }
  }

  const auditLogId = await recordAuditLog(ctx, {
    entityType: "task",
    entityId: data.id,
    action: "create",
    before: null,
    after: data as unknown as Record<string, unknown>,
  });

  return {
    task: enrichTaskWithUrgency(data, thresholds, now),
    auditLogId,
  };
}

export async function updateTask(
  db: PlanningDb,
  ctx: ActorContext,
  taskId: string,
  rawInput: unknown
): Promise<{ task: EnrichedTask; auditLogId: string | null }> {
  const input = updateTaskSchema.parse(rawInput);

  const { data: before, error: fetchError } = await db
    .from("tasks")
    .select("*")
    .eq("id", taskId)
    .eq("user_id", ctx.userId)
    .maybeSingle();

  if (fetchError || !before) {
    throw new Error("Task not found");
  }

  const now = new Date();
  const thresholds = await getUserThresholds(db, ctx.userId);
  const history = Array.isArray(before.lifecycle_history)
    ? [...(before.lifecycle_history as Array<Record<string, unknown>>)]
    : [];

  let postponedCount = before.postponed_count ?? 0;
  if (
    input.due_at &&
    before.due_at &&
    new Date(input.due_at).getTime() > new Date(before.due_at).getTime()
  ) {
    postponedCount += 1;
    history.push({
      event: "postponed",
      at: now.toISOString(),
      from: before.due_at,
      to: input.due_at,
    });
  }

  let completedAt = before.completed_at;
  if (input.status === "completed" && before.status !== "completed") {
    completedAt = now.toISOString();
    history.push({ event: "completed", at: completedAt, actor: ctx.actor });
  } else if (input.status && input.status !== "completed") {
    completedAt = null;
  }

  const nextManual = input.urgency_is_manual ?? before.urgency_is_manual;
  const nextUrgency = input.urgency ?? before.urgency;

  const { data: updated, error: updateError } = await db
    .from("tasks")
    .update({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.due_at !== undefined ? { due_at: input.due_at } : {}),
      ...(input.due_time_set !== undefined
        ? { due_time_set: input.due_time_set }
        : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.urgency !== undefined ? { urgency: nextUrgency } : {}),
      ...(input.urgency_is_manual !== undefined
        ? { urgency_is_manual: nextManual }
        : {}),
      ...(input.importance !== undefined
        ? { importance: input.importance }
        : {}),
      ...(input.category_id !== undefined
        ? { category_id: input.category_id }
        : {}),
      ...(input.estimated_minutes !== undefined
        ? { estimated_minutes: input.estimated_minutes }
        : {}),
      ...(input.parent_task_id !== undefined
        ? { parent_task_id: input.parent_task_id }
        : {}),
      ...(input.rrule !== undefined ? { rrule: input.rrule } : {}),
      ...(input.rrule_exceptions !== undefined
        ? { rrule_exceptions: input.rrule_exceptions }
        : {}),
      ...(input.tags !== undefined ? { tags: input.tags } : {}),
      ...(input.depends_on !== undefined
        ? { depends_on: input.depends_on }
        : {}),
      postponed_count: postponedCount,
      completed_at: completedAt,
      lifecycle_history: history as Json,
    })
    .eq("id", taskId)
    .eq("user_id", ctx.userId)
    .select("*")
    .single();

  if (updateError || !updated) {
    throw new Error(`Failed to update task: ${updateError?.message ?? ""}`);
  }

  const auditLogId = await recordAuditLog(ctx, {
    entityType: "task",
    entityId: updated.id,
    action: input.status === "completed" ? "complete" : "update",
    before: before as unknown as Record<string, unknown>,
    after: updated as unknown as Record<string, unknown>,
  });

  return {
    task: enrichTaskWithUrgency(updated, thresholds, now),
    auditLogId,
  };
}

export async function completeTask(
  db: PlanningDb,
  ctx: ActorContext,
  taskId: string
): Promise<{ task: EnrichedTask; auditLogId: string | null }> {
  return updateTask(db, ctx, taskId, { status: "completed" });
}

export async function deleteTask(
  db: PlanningDb,
  ctx: ActorContext,
  taskId: string
): Promise<{ task: EnrichedTask; auditLogId: string | null }> {
  const { data: before } = await db
    .from("tasks")
    .select("*")
    .eq("id", taskId)
    .eq("user_id", ctx.userId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!before) {
    throw new Error("Task not found");
  }

  const now = new Date();
  const thresholds = await getUserThresholds(db, ctx.userId);
  const { data: updated, error } = await db
    .from("tasks")
    .update({ deleted_at: now.toISOString() })
    .eq("id", taskId)
    .eq("user_id", ctx.userId)
    .select("*")
    .single();

  if (error || !updated) {
    throw new Error(`Failed to delete task: ${error?.message ?? ""}`);
  }

  const auditLogId = await recordAuditLog(ctx, {
    entityType: "task",
    entityId: updated.id,
    action: "delete",
    before: before as unknown as Record<string, unknown>,
    after: updated as unknown as Record<string, unknown>,
  });

  return {
    task: enrichTaskWithUrgency(updated, thresholds, now),
    auditLogId,
  };
}

export async function restoreTask(
  db: PlanningDb,
  ctx: ActorContext,
  taskId: string
): Promise<{ task: EnrichedTask; auditLogId: string | null }> {
  const { data: before } = await db
    .from("tasks")
    .select("*")
    .eq("id", taskId)
    .eq("user_id", ctx.userId)
    .not("deleted_at", "is", null)
    .maybeSingle();

  if (!before) {
    throw new Error("Deleted task not found");
  }

  const deletedMs = new Date(before.deleted_at!).getTime();
  if (Date.now() - deletedMs > THIRTY_DAYS_MS) {
    throw new Error("Task exceeded the 30-day trash retention window");
  }

  const thresholds = await getUserThresholds(db, ctx.userId);
  const { data: updated, error } = await db
    .from("tasks")
    .update({ deleted_at: null })
    .eq("id", taskId)
    .eq("user_id", ctx.userId)
    .select("*")
    .single();

  if (error || !updated) {
    throw new Error(`Failed to restore task: ${error?.message ?? ""}`);
  }

  const auditLogId = await recordAuditLog(ctx, {
    entityType: "task",
    entityId: updated.id,
    action: "restore",
    before: before as unknown as Record<string, unknown>,
    after: updated as unknown as Record<string, unknown>,
  });

  return {
    task: enrichTaskWithUrgency(updated, thresholds, new Date()),
    auditLogId,
  };
}

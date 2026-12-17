import { z } from "zod";
import {
  completeTask,
  createEvent,
  createReminder,
  createTask,
  deleteTask,
  getDailySummary,
  getEvents,
  getTasks,
  getUserTimezone,
  search,
  type ActorContext,
  type PlanningDb,
} from "@/lib/planning-operations";
import { parseQuickAddLocally } from "@/lib/engines/nlp-parser";
import { executeCommand } from "@/lib/integrations/commands";
import {
  findDuplicatePendingReminder,
  type ReminderSnapshot,
} from "@/lib/integrations/reminders";
import type { IntegrationProject } from "@/lib/integrations/types";

export interface ProjectActionOutcome {
  status: number;
  body: Record<string, unknown>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function resolveDateTime(
  value: string,
  fallbackText: string,
  timezone: string
): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2})/.test(trimmed)) {
    const ms = Date.parse(trimmed);
    if (Number.isFinite(ms)) return new Date(ms).toISOString();
  }
  const direct = parseQuickAddLocally(trimmed, timezone);
  if (direct.dueAt) {
    const ms = Date.parse(direct.dueAt);
    if (Number.isFinite(ms)) return new Date(ms).toISOString();
  }
  if (fallbackText) {
    const combined = parseQuickAddLocally(`${fallbackText} ${trimmed}`, timezone);
    if (combined.dueAt) {
      const ms = Date.parse(combined.dueAt);
      if (Number.isFinite(ms)) return new Date(ms).toISOString();
    }
  }
  return null;
}

const urgencyEnum = z.enum(["emergency", "high", "medium", "low"]);

const createTaskActionSchema = z.object({
  action: z.literal("create_task"),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).nullable().optional(),
  due_at: z.string().trim().min(1).optional(),
  urgency: urgencyEnum.optional(),
  importance: z.boolean().optional(),
  category_id: z.string().uuid().nullable().optional(),
  estimated_minutes: z.number().int().min(1).max(1440).nullable().optional(),
  rrule: z.string().trim().max(500).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
});

const createEventActionSchema = z.object({
  action: z.literal("create_event"),
  title: z.string().trim().min(1).max(200),
  start_at: z.string().trim().min(1),
  end_at: z.string().trim().min(1).optional(),
  all_day: z.boolean().optional(),
  location: z.string().trim().max(300).nullable().optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  category_id: z.string().uuid().nullable().optional(),
  rrule: z.string().trim().max(500).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional(),
});

const createReminderActionSchema = z.object({
  action: z.literal("create_reminder"),
  title: z.string().trim().min(1).max(200).optional(),
  task_id: z.string().uuid().nullable().optional(),
  event_id: z.string().uuid().nullable().optional(),
  remind_at: z.string().trim().min(1),
  channel: z.enum(["push", "email", "in_app"]).optional(),
  offset_minutes: z.number().int().min(0).max(43200).optional(),
});

const taskRefActionSchema = z.object({
  task_id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(200).optional(),
});

const searchActionSchema = z.object({
  q: z.string().trim().min(1).max(120),
  type: z.enum(["tasks", "events", "all"]).optional(),
});

const listTasksSchema = z.object({
  limit: z.number().int().min(1).max(200).optional(),
  status: z.enum(["todo", "in_progress", "completed", "cancelled"]).optional(),
});

async function findTaskByRef(
  db: PlanningDb,
  ctx: ActorContext,
  ref: { task_id?: string; title?: string }
) {
  if (ref.task_id) {
    const { data } = await db
      .from("tasks")
      .select("id, title")
      .eq("id", ref.task_id)
      .eq("user_id", ctx.userId)
      .is("deleted_at", null)
      .maybeSingle();
    if (data) return data;
  }
  if (ref.title) {
    const term = ref.title.toLowerCase();
    const tasks = await getTasks(db, ctx, { limit: 200 });
    const open = tasks.filter(
      (t) => t.status === "todo" || t.status === "in_progress"
    );
    return (
      open.find((t) => t.title.toLowerCase() === term) ??
      open.find((t) => t.title.toLowerCase().includes(term)) ??
      // For complete_task allow already-completed matches too
      tasks.find((t) => t.title.toLowerCase().includes(term)) ??
      null
    );
  }
  return null;
}

/**
 * Execute a structured or natural-language action received on a project's
 * inbound webhook URL. The caller has already authenticated the project.
 */
export async function executeProjectAction(params: {
  db: PlanningDb;
  userId: string;
  project: IntegrationProject;
  payload: unknown;
}): Promise<ProjectActionOutcome> {
  const { db, userId, project } = params;
  if (!isRecord(params.payload)) {
    return {
      status: 400,
      body: { ok: false, error: "Request body must be a JSON object" },
    };
  }

  const body = params.payload;
  const timezone = await getUserTimezone(db, { userId, actor: "integration" });
  const ctx: ActorContext = {
    userId,
    actor: "integration",
    apiKeyId: project.api_key_id,
    timezone,
  };

  const rawAction =
    typeof body.action === "string" ? body.action.trim().toLowerCase() : "";

  // Natural-language / command mode: { text: "..." } or { message: "..." }
  const textValue =
    typeof body.text === "string"
      ? body.text
      : typeof body.message === "string"
        ? body.message
        : null;

  if (!rawAction && textValue) {
    const result = await executeCommand({
      db,
      userId,
      text: textValue,
      timezone,
    });
    return {
      status: result.ok ? 200 : 400,
      body: { ...result },
    };
  }

  if (rawAction === "ping" || rawAction === "test") {
    return {
      status: 200,
      body: {
        ok: true,
        action: "ping",
        pong: true,
        project: { id: project.id, name: project.name },
        time: new Date().toISOString(),
      },
    };
  }

  if (rawAction === "text" || rawAction === "command" || rawAction === "quick_add") {
    if (!textValue) {
      return {
        status: 400,
        body: { ok: false, error: "Provide a non-empty `text` field" },
      };
    }
    const result = await executeCommand({
      db,
      userId,
      text: textValue,
      timezone,
    });
    return {
      status: result.ok ? 200 : 400,
      body: { ...result },
    };
  }

  try {
    switch (rawAction) {
      case "create_task": {
        const input = createTaskActionSchema.parse(body);
        let dueAt: string | null = null;
        if (input.due_at) {
          dueAt = resolveDateTime(input.due_at, input.title, timezone);
          if (!dueAt) {
            return {
              status: 400,
              body: {
                ok: false,
                error: `Could not understand due_at “${input.due_at}”. Use ISO 8601 or text like “tomorrow at 5pm”.`,
              },
            };
          }
        }
        const created = await createTask(db, ctx, {
          title: input.title,
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(dueAt ? { due_at: dueAt, due_time_set: true } : {}),
          ...(input.urgency ? { urgency: input.urgency, urgency_is_manual: true } : {}),
          ...(input.importance !== undefined ? { importance: input.importance } : {}),
          ...(input.category_id !== undefined ? { category_id: input.category_id } : {}),
          ...(input.estimated_minutes !== undefined
            ? { estimated_minutes: input.estimated_minutes }
            : {}),
          ...(input.rrule ? { rrule: input.rrule } : {}),
          ...(input.tags ? { tags: [...input.tags, "project"] } : { tags: ["project"] }),
        });
        return {
          status: 201,
          body: { ok: true, action: "create_task", task: created.task, audit_log_id: created.auditLogId },
        };
      }

      case "create_event": {
        const input = createEventActionSchema.parse(body);
        const startAt = resolveDateTime(input.start_at, input.title, timezone);
        if (!startAt) {
          return {
            status: 400,
            body: {
              ok: false,
              error: `Could not understand start_at “${input.start_at}”. Use ISO 8601 or text like “tomorrow at 3pm”.`,
            },
          };
        }
        let endAt: string | null = null;
        if (input.end_at) {
          endAt = resolveDateTime(input.end_at, input.title, timezone);
          if (!endAt) {
            return {
              status: 400,
              body: { ok: false, error: `Could not understand end_at “${input.end_at}”.` },
            };
          }
        } else if (!input.all_day) {
          endAt = new Date(new Date(startAt).getTime() + 60 * 60_000).toISOString();
        }
        const created = await createEvent(db, ctx, {
          title: input.title,
          start_at: startAt,
          ...(endAt ? { end_at: endAt } : {}),
          ...(input.all_day !== undefined ? { all_day: input.all_day } : {}),
          ...(input.location !== undefined ? { location: input.location } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.category_id !== undefined ? { category_id: input.category_id } : {}),
          ...(input.rrule ? { rrule: input.rrule } : {}),
          ...(input.color !== undefined ? { color: input.color } : {}),
          timezone,
        });
        return {
          status: 201,
          body: { ok: true, action: "create_event", event: created.event, audit_log_id: created.auditLogId },
        };
      }

      case "create_reminder": {
        const input = createReminderActionSchema.parse(body);
        const remindAt = resolveDateTime(input.remind_at, input.title ?? "", timezone);
        if (!remindAt) {
          return {
            status: 400,
            body: {
              ok: false,
              error: `Could not understand remind_at “${input.remind_at}”. Use ISO 8601 or text like “in 30 minutes”.`,
            },
          };
        }
        let taskId = input.task_id ?? null;
        const eventId = input.event_id ?? null;
        let createdTask = null;
        if (!taskId && !eventId) {
          if (!input.title) {
            return {
              status: 400,
              body: {
                ok: false,
                error: "Provide `task_id`, `event_id`, or a `title` to create a reminder task.",
              },
            };
          }
          const parsed = parseQuickAddLocally(input.title, timezone);
          const task = await createTask(db, ctx, {
            title: (parsed.title || input.title).slice(0, 200),
            due_at: remindAt,
            due_time_set: true,
            tags: ["reminder", "project"],
          });
          taskId = task.task.id;
          createdTask = task.task;
        }
        const desiredChannel = input.channel ?? "push";
        let createdReminder: ReminderSnapshot | null = null;
        let reminderAuditId: string | null = null;
        if (createdTask && taskId) {
          createdReminder = await findDuplicatePendingReminder({
            db,
            userId,
            taskId,
            remindAt,
            channel: desiredChannel,
          });
        }
        if (!createdReminder) {
          const created = await createReminder(db, ctx, {
            ...(taskId ? { task_id: taskId } : {}),
            ...(eventId ? { event_id: eventId } : {}),
            remind_at: remindAt,
            ...(input.channel ? { channel: input.channel } : {}),
            ...(input.offset_minutes !== undefined
              ? { offset_minutes: input.offset_minutes }
              : {}),
          });
          createdReminder = created.reminder as unknown as ReminderSnapshot;
          reminderAuditId = created.auditLogId;
        }
        return {
          status: 201,
          body: {
            ok: true,
            action: "create_reminder",
            reminder: createdReminder,
            ...(createdTask ? { task: createdTask } : {}),
            audit_log_id: reminderAuditId,
          },
        };
      }

      case "complete_task": {
        const input = taskRefActionSchema.parse(body);
        if (!input.task_id && !input.title) {
          return {
            status: 400,
            body: { ok: false, error: "Provide `task_id` or `title`" },
          };
        }
        const target = await findTaskByRef(db, ctx, input);
        if (!target) {
          return { status: 404, body: { ok: false, error: "Task not found" } };
        }
        const completed = await completeTask(db, ctx, target.id);
        return {
          status: 200,
          body: {
            ok: true,
            action: "complete_task",
            task: completed.task,
            audit_log_id: completed.auditLogId,
          },
        };
      }

      case "delete_task": {
        const input = taskRefActionSchema.parse(body);
        if (!input.task_id && !input.title) {
          return {
            status: 400,
            body: { ok: false, error: "Provide `task_id` or `title`" },
          };
        }
        const target = await findTaskByRef(db, ctx, input);
        if (!target) {
          return { status: 404, body: { ok: false, error: "Task not found" } };
        }
        const deleted = await deleteTask(db, ctx, target.id);
        return {
          status: 200,
          body: {
            ok: true,
            action: "delete_task",
            task: deleted.task,
            audit_log_id: deleted.auditLogId,
          },
        };
      }

      case "list_tasks": {
        const input = listTasksSchema.parse(body);
        const tasks = await getTasks(db, ctx, {
          ...(input.limit ? { limit: input.limit } : { limit: 50 }),
          ...(input.status ? { status: input.status } : {}),
        });
        return {
          status: 200,
          body: { ok: true, action: "list_tasks", tasks },
        };
      }

      case "today":
      case "summary": {
        const summary = await getDailySummary(db, ctx);
        return {
          status: 200,
          body: { ok: true, action: "today", summary },
        };
      }

      case "agenda": {
        const now = new Date();
        const events = await getEvents(db, ctx, {
          range_start: now.toISOString(),
          range_end: new Date(now.getTime() + 7 * 86_400_000).toISOString(),
        });
        return { status: 200, body: { ok: true, action: "agenda", events } };
      }

      case "search": {
        const input = searchActionSchema.parse(body);
        const results = await search(db, ctx, {
          q: input.q,
          ...(input.type ? { type: input.type } : {}),
        });
        return { status: 200, body: { ok: true, action: "search", ...results } };
      }

      default:
        return {
          status: 400,
          body: {
            ok: false,
            error: rawAction
              ? `Unknown action “${rawAction}”. Supported: ping, text, create_task, create_event, create_reminder, complete_task, delete_task, list_tasks, today, agenda, search.`
              : "Provide `action` (or `text` for natural-language quick add).",
          },
        };
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        status: 400,
        body: { ok: false, error: "Validation failed", details: error.flatten() },
      };
    }
    const message =
      error instanceof Error ? error.message : "Unable to process inbound action";
    return { status: 400, body: { ok: false, error: message } };
  }
}

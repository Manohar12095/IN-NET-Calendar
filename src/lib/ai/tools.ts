import { tool } from "ai";
import { z } from "zod";
import { queryPersonalizedGlobalOccurrences } from "@/lib/global-calendar/personalization";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sanitizeSearchTerm } from "@/lib/security/query";
import type { ActorContext, PlanningDb } from "@/lib/planning-operations";
import {
  completeTask,
  createEvent,
  createReminder,
  createTask,
  deleteEvent,
  deleteTask,
  findFreeSlots,
  getDailySummary,
  getEvents,
  getTasks,
  search,
  updateEvent,
  updateTask,
} from "@/lib/planning-operations";
import {
  createTaskSchema,
  taskStatusEnum,
  updateTaskSchema,
} from "@/lib/schemas/task";
import {
  createEventSchema,
  updateEventSchema,
} from "@/lib/schemas/event";
import { createReminderSchema } from "@/lib/schemas/reminder";

export interface AiAutoApplyConfig {
  create: boolean;
  update: boolean;
  complete: boolean;
  delete: boolean;
}

export function normalizeAiAutoApply(raw: unknown): AiAutoApplyConfig {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    create: typeof obj.create === "boolean" ? obj.create : true,
    update: typeof obj.update === "boolean" ? obj.update : false,
    complete: typeof obj.complete === "boolean" ? obj.complete : true,
    delete: typeof obj.delete === "boolean" ? obj.delete : false,
  };
}

export const aiConfirmActionSchema = z.discriminatedUnion("actionType", [
  z.object({
    actionType: z.literal("create_task"),
    input: createTaskSchema,
  }),
  z.object({
    actionType: z.literal("update_task"),
    taskId: z.string().uuid(),
    input: updateTaskSchema,
  }),
  z.object({
    actionType: z.literal("complete_task"),
    taskId: z.string().uuid(),
  }),
  z.object({
    actionType: z.literal("delete_task"),
    taskId: z.string().uuid(),
  }),
  z.object({
    actionType: z.literal("create_event"),
    input: createEventSchema,
  }),
  z.object({
    actionType: z.literal("update_event"),
    eventId: z.string().uuid(),
    input: updateEventSchema,
  }),
  z.object({
    actionType: z.literal("delete_event"),
    eventId: z.string().uuid(),
    scope: z.enum(["series", "occurrence"]).optional(),
    occurrenceStartAt: z.string().datetime({ offset: true }).optional(),
  }),
  z.object({
    actionType: z.literal("create_reminder"),
    input: createReminderSchema,
  }),
]);

export type AiConfirmActionPayload = z.infer<typeof aiConfirmActionSchema>;

export async function executeConfirmedAiAction(
  db: PlanningDb,
  ctx: ActorContext,
  action: AiConfirmActionPayload
): Promise<{
  status: "applied";
  actionType: AiConfirmActionPayload["actionType"];
  auditLogId: string | null;
  summary: string;
  data: unknown;
}> {
  const aiCtx: ActorContext = { ...ctx, actor: "ai_chat" };

  switch (action.actionType) {
    case "create_task": {
      const res = await createTask(db, aiCtx, action.input);
      return {
        status: "applied",
        actionType: action.actionType,
        auditLogId: res.auditLogId,
        summary: `Created task "${res.task.title}"`,
        data: res.task,
      };
    }
    case "update_task": {
      const res = await updateTask(db, aiCtx, action.taskId, action.input);
      return {
        status: "applied",
        actionType: action.actionType,
        auditLogId: res.auditLogId,
        summary: `Updated task "${res.task.title}"`,
        data: res.task,
      };
    }
    case "complete_task": {
      const res = await completeTask(db, aiCtx, action.taskId);
      return {
        status: "applied",
        actionType: action.actionType,
        auditLogId: res.auditLogId,
        summary: `Completed task "${res.task.title}"`,
        data: res.task,
      };
    }
    case "delete_task": {
      const res = await deleteTask(db, aiCtx, action.taskId);
      return {
        status: "applied",
        actionType: action.actionType,
        auditLogId: res.auditLogId,
        summary: `Moved task "${res.task.title}" to Trash`,
        data: res.task,
      };
    }
    case "create_event": {
      const res = await createEvent(db, aiCtx, action.input);
      return {
        status: "applied",
        actionType: action.actionType,
        auditLogId: res.auditLogId,
        summary: `Created event "${res.event.title}"`,
        data: res.event,
      };
    }
    case "update_event": {
      const res = await updateEvent(db, aiCtx, action.eventId, action.input);
      return {
        status: "applied",
        actionType: action.actionType,
        auditLogId: res.auditLogId,
        summary: `Updated event "${res.event.title}"`,
        data: res.event,
      };
    }
    case "delete_event": {
      const res = await deleteEvent(db, aiCtx, action.eventId, {
        scope: action.scope,
        occurrenceStartAt: action.occurrenceStartAt,
      });
      return {
        status: "applied",
        actionType: action.actionType,
        auditLogId: res.auditLogId,
        summary:
          action.scope === "occurrence"
            ? `Removed occurrence from "${res.event.title}"`
            : `Moved event "${res.event.title}" to Trash`,
        data: res.event,
      };
    }
    case "create_reminder": {
      const res = await createReminder(db, aiCtx, action.input);
      return {
        status: "applied",
        actionType: action.actionType,
        auditLogId: res.auditLogId,
        summary: `Scheduled reminder for ${res.reminder.remind_at}`,
        data: res.reminder,
      };
    }
  }
}

export function buildPlannerAiTools(
  db: PlanningDb,
  ctx: ActorContext,
  autoApply: AiAutoApplyConfig
) {
  const aiCtx: ActorContext = { ...ctx, actor: "ai_chat" };

  return {
    get_daily_summary: tool({
      description:
        "Get today's or a target date's full planning snapshot including tasks, overdue items, carried forward count, and scheduled events.",
      inputSchema: z.object({
        dateIso: z
          .string()
          .optional()
          .describe("Optional ISO timestamp for the target day"),
      }),
      execute: async ({ dateIso }) => {
        return getDailySummary(db, aiCtx, dateIso);
      },
    }),

    list_tasks: tool({
      description:
        "List tasks filtered by status, urgency, smart_list (overdue/today/this_week/no_deadline/completed), or search query.",
      inputSchema: z.object({
        status: taskStatusEnum.optional(),
        urgency: z.enum(["emergency", "high", "medium", "low"]).optional(),
        smart_list: z
          .enum(["overdue", "today", "this_week", "no_deadline", "completed"])
          .optional(),
        search: z.string().optional(),
      }),
      execute: async (input) => {
        const tasks = await getTasks(db, aiCtx, input);
        return { count: tasks.length, tasks: tasks.slice(0, 30) };
      },
    }),

    list_events: tool({
      description:
        "List expanded calendar events inside an ISO time window.",
      inputSchema: z.object({
        range_start: z.string().datetime({ offset: true }),
        range_end: z.string().datetime({ offset: true }),
      }),
      execute: async ({ range_start, range_end }) => {
        const events = await getEvents(db, aiCtx, { range_start, range_end });
        return { count: events.length, events: events.slice(0, 40) };
      },
    }),

    find_free_slots: tool({
      description:
        "Find open free time slots inside a day or multi-day window that fit a given duration in minutes.",
      inputSchema: z.object({
        range_start: z.string().datetime({ offset: true }),
        range_end: z.string().datetime({ offset: true }),
        duration_minutes: z.number().int().min(10).max(720).default(30),
        workday_start_hour: z.number().int().min(0).max(23).default(8),
        workday_end_hour: z.number().int().min(1).max(24).default(22),
      }),
      execute: async (input) => {
        const slots = await findFreeSlots(db, aiCtx, input);
        return { count: slots.length, slots: slots.slice(0, 15) };
      },
    }),

    search_workspace: tool({
      description: "Search across tasks and events.",
      inputSchema: z.object({
        q: z.string().min(1).max(160),
      }),
      execute: async ({ q }) => {
        return search(db, aiCtx, { q });
      },
    }),

    create_task: tool({
      description: "Create a new task for the user.",
      inputSchema: createTaskSchema,
      execute: async (input) => {
        const action: AiConfirmActionPayload = {
          actionType: "create_task",
          input,
        };
        if (!autoApply.create) {
          return {
            status: "confirmation_required" as const,
            summary: `Create task "${input.title}"${input.due_at ? ` due ${input.due_at}` : ""}`,
            payload: action,
          };
        }
        return executeConfirmedAiAction(db, aiCtx, action);
      },
    }),

    complete_task: tool({
      description: "Mark an existing task as completed.",
      inputSchema: z.object({
        taskId: z.string().uuid(),
        taskTitle: z.string().optional(),
      }),
      execute: async ({ taskId, taskTitle }) => {
        const action: AiConfirmActionPayload = {
          actionType: "complete_task",
          taskId,
        };
        if (!autoApply.complete) {
          return {
            status: "confirmation_required" as const,
            summary: `Mark task "${taskTitle ?? taskId}" completed`,
            payload: action,
          };
        }
        return executeConfirmedAiAction(db, aiCtx, action);
      },
    }),

    update_task: tool({
      description:
        "Propose or apply edits to an existing task (title, due_at, urgency, status, description). Shows confirmation card unless auto-apply updates is enabled.",
      inputSchema: z.object({
        taskId: z.string().uuid(),
        taskTitle: z.string().optional(),
        patch: updateTaskSchema,
      }),
      execute: async ({ taskId, taskTitle, patch }) => {
        const action: AiConfirmActionPayload = {
          actionType: "update_task",
          taskId,
          input: patch,
        };
        if (!autoApply.update) {
          const changedFields = Object.keys(patch).join(", ");
          return {
            status: "confirmation_required" as const,
            summary: `Update task "${taskTitle ?? taskId}" (${changedFields})`,
            payload: action,
          };
        }
        return executeConfirmedAiAction(db, aiCtx, action);
      },
    }),

    delete_task: tool({
      description:
        "Move a task to Trash (soft delete). Requires user confirmation card unless auto-apply delete is enabled.",
      inputSchema: z.object({
        taskId: z.string().uuid(),
        taskTitle: z.string().optional(),
      }),
      execute: async ({ taskId, taskTitle }) => {
        const action: AiConfirmActionPayload = {
          actionType: "delete_task",
          taskId,
        };
        if (!autoApply.delete) {
          return {
            status: "confirmation_required" as const,
            summary: `Move task "${taskTitle ?? taskId}" to Trash`,
            payload: action,
          };
        }
        return executeConfirmedAiAction(db, aiCtx, action);
      },
    }),

    create_event: tool({
      description: "Schedule a new calendar event or time block.",
      inputSchema: createEventSchema,
      execute: async (input) => {
        const action: AiConfirmActionPayload = {
          actionType: "create_event",
          input,
        };
        if (!autoApply.create) {
          return {
            status: "confirmation_required" as const,
            summary: `Create event "${input.title}" (${input.start_at})`,
            payload: action,
          };
        }
        return executeConfirmedAiAction(db, aiCtx, action);
      },
    }),

    update_event: tool({
      description:
        "Reschedule or edit an existing calendar event. Requires confirmation unless auto-apply updates is enabled.",
      inputSchema: z.object({
        eventId: z.string().uuid(),
        eventTitle: z.string().optional(),
        patch: updateEventSchema,
      }),
      execute: async ({ eventId, eventTitle, patch }) => {
        const action: AiConfirmActionPayload = {
          actionType: "update_event",
          eventId,
          input: patch,
        };
        if (!autoApply.update) {
          const changedFields = Object.keys(patch).join(", ");
          return {
            status: "confirmation_required" as const,
            summary: `Update event "${eventTitle ?? eventId}" (${changedFields})`,
            payload: action,
          };
        }
        return executeConfirmedAiAction(db, aiCtx, action);
      },
    }),

    delete_event: tool({
      description:
        "Move an event (or one recurring occurrence) to Trash. Requires confirmation unless auto-apply delete is enabled.",
      inputSchema: z.object({
        eventId: z.string().uuid(),
        eventTitle: z.string().optional(),
        scope: z.enum(["series", "occurrence"]).optional(),
        occurrenceStartAt: z.string().datetime({ offset: true }).optional(),
      }),
      execute: async ({ eventId, eventTitle, scope, occurrenceStartAt }) => {
        const action: AiConfirmActionPayload = {
          actionType: "delete_event",
          eventId,
          scope,
          occurrenceStartAt,
        };
        if (!autoApply.delete) {
          return {
            status: "confirmation_required" as const,
            summary:
              scope === "occurrence"
                ? `Remove occurrence of "${eventTitle ?? eventId}"`
                : `Move event "${eventTitle ?? eventId}" to Trash`,
            payload: action,
          };
        }
        return executeConfirmedAiAction(db, aiCtx, action);
      },
    }),

    create_reminder: tool({
      description: "Schedule a reminder (push, email, or in_app).",
      inputSchema: createReminderSchema,
      execute: async (input) => {
        const action: AiConfirmActionPayload = {
          actionType: "create_reminder",
          input,
        };
        if (!autoApply.create) {
          return {
            status: "confirmation_required" as const,
            summary: `Schedule ${input.channel ?? "push"} reminder at ${input.remind_at}`,
            payload: action,
          };
        }
        return executeConfirmedAiAction(db, aiCtx, action);
      },
    }),

    get_global_and_regional_events: tool({
      description:
        "Retrieve real database-backed international observances, national holidays, state holidays, and regional/district festivals personalized to the user's location or a specified region. Distinguishes confirmed vs provisional/traditional-window dates.",
      inputSchema: z.object({
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        countryCode: z.string().optional(),
        state: z.string().optional(),
        district: z.string().optional(),
        search: z.string().optional(),
      }),
      execute: async (input) => {
        const occurrences = await queryPersonalizedGlobalOccurrences({
          userId: aiCtx.userId,
          startDate: input.startDate,
          endDate: input.endDate,
          countryOverride: input.countryCode ?? null,
          stateOverride: input.state ?? null,
          districtOverride: input.district ?? null,
          search: input.search ?? null,
          limit: 60,
        });
        return {
          count: occurrences.length,
          events: occurrences.map((o) => ({
            name: o.canonicalName,
            localName: o.localName,
            startDate: o.startDate,
            endDate: o.endDate,
            scope: o.sourceLocationLabel,
            calendarSystem: o.calendarSystem,
            confirmationStatus: o.confirmationStatus,
            officialStatus: o.officialStatus,
          })),
        };
      },
    }),

    search_verified_knowledge_base: tool({
      description:
        "Search administrator-approved knowledge base entries for verified answers about IN NET Calendar features or regional event guidance.",
      inputSchema: z.object({ query: z.string().min(1).max(200) }),
      execute: async ({ query }) => {
        try {
          const safeQuery = sanitizeSearchTerm(query, 120);
          if (!safeQuery) return { entries: [] };
          const admin = createSupabaseAdminClient();
          const { data } = await admin
            .from("ai_knowledge_base")
            .select("id, title, answer_en, answer_ta, tags")
            .eq("is_active", true)
            .or(`title.ilike.%${safeQuery}%,question_pattern.ilike.%${safeQuery}%,answer_en.ilike.%${safeQuery}%`)
            .limit(8);
          return { entries: data ?? [] };
        } catch {
          return { entries: [] };
        }
      },
    }),

    record_unanswered_question: tool({
      description:
        "Log a user question to the Admin AI Unanswered Questions queue whenever verified official holiday dates or knowledge entries are unavailable, so an administrator can supply a verified answer.",
      inputSchema: z.object({
        question: z.string().min(3).max(500),
        userLanguage: z.string().optional().default("en"),
        failureReason: z.string().max(300),
      }),
      execute: async ({ question, userLanguage, failureReason }) => {
        try {
          const admin = createSupabaseAdminClient();
          await admin.from("ai_unanswered_questions").insert({
            user_id: aiCtx.userId,
            question,
            user_language: userLanguage,
            failure_reason: failureReason,
            status: "unresolved",
          });
          return { recorded: true };
        } catch {
          return { recorded: false };
        }
      },
    }),
  };
}

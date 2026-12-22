import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import {
  type ApiScope,
  authenticateApiRequest,
  hasPermissionScope,
  recordApiRequest,
} from "@/lib/api-auth";
import { queryPersonalizedGlobalOccurrences } from "@/lib/global-calendar/personalization";
import {
  completeTask,
  createEvent,
  createReminder,
  createTask,
  deleteEvent,
  deleteTask,
  findFreeSlots,
  getCalendar,
  getDailySummary,
  getEvents,
  getReminders,
  getTasks,
  search,
  updateEvent,
  updateTask,
} from "@/lib/planning-operations";
import { createEventSchema, updateEventSchema } from "@/lib/schemas/event";
import { createReminderSchema } from "@/lib/schemas/reminder";
import {
  createTaskSchema,
  taskStatusEnum,
  updateTaskSchema,
} from "@/lib/schemas/task";

function jsonResult(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

function forbiddenScopeResult(scope: ApiScope) {
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({
          error: `FORBIDDEN_SCOPE: API key lacks "${scope}" permission`,
        }),
      },
    ],
  };
}

async function handleMcpHttp(request: Request): Promise<Response> {
  // Scope checks are enforced per tool below so write-only keys can use
  // create/update/complete/delete tools over MCP without a read scope.
  const auth = await authenticateApiRequest(request, null, { actor: "mcp" });
  if (!auth.ok) return auth.response;

  const { adminDb, ctx, permissions, apiKeyId, userId, startedAt } = auth.value;
  const path = new URL(request.url).pathname;

  const server = new McpServer({
    name: "in-net-calendar-mcp",
    version: "1.0.0",
  });

  server.registerTool(
    "get_daily_summary",
    {
      description: "Get today's planning summary, carried-forward count, and schedule.",
      inputSchema: z.object({ dateIso: z.string().optional() }),
    },
    async ({ dateIso }) => {
      if (!hasPermissionScope(permissions, "read")) {
        return forbiddenScopeResult("read");
      }
      const summary = await getDailySummary(adminDb, ctx, dateIso);
      return jsonResult(summary);
    }
  );

  server.registerTool(
    "list_tasks",
    {
      description: "List tasks filtered by status, urgency, smart_list, or search.",
      inputSchema: z.object({
        status: taskStatusEnum.optional(),
        urgency: z.enum(["emergency", "high", "medium", "low"]).optional(),
        smart_list: z
          .enum(["overdue", "today", "this_week", "no_deadline", "completed"])
          .optional(),
        search: z.string().optional(),
      }),
    },
    async (args) => {
      if (!hasPermissionScope(permissions, "read")) {
        return forbiddenScopeResult("read");
      }
      return jsonResult(await getTasks(adminDb, ctx, args));
    }
  );

  server.registerTool(
    "create_task",
    {
      description: "Create a new task (requires create permission).",
      inputSchema: createTaskSchema,
    },
    async (args) => {
      if (!hasPermissionScope(permissions, "create")) {
        return forbiddenScopeResult("create");
      }
      return jsonResult(await createTask(adminDb, ctx, args));
    }
  );

  server.registerTool(
    "update_task",
    {
      description: "Update an existing task (requires update permission).",
      inputSchema: z.object({
        taskId: z.string().uuid(),
        patch: updateTaskSchema,
      }),
    },
    async ({ taskId, patch }) => {
      if (!hasPermissionScope(permissions, "update")) {
        return forbiddenScopeResult("update");
      }
      return jsonResult(await updateTask(adminDb, ctx, taskId, patch));
    }
  );

  server.registerTool(
    "complete_task",
    {
      description: "Mark a task completed (requires complete permission).",
      inputSchema: z.object({ taskId: z.string().uuid() }),
    },
    async ({ taskId }) => {
      if (!hasPermissionScope(permissions, "complete")) {
        return forbiddenScopeResult("complete");
      }
      return jsonResult(await completeTask(adminDb, ctx, taskId));
    }
  );

  server.registerTool(
    "delete_task",
    {
      description: "Soft-delete a task to Trash (requires delete permission).",
      inputSchema: z.object({ taskId: z.string().uuid() }),
    },
    async ({ taskId }) => {
      if (!hasPermissionScope(permissions, "delete")) {
        return forbiddenScopeResult("delete");
      }
      return jsonResult(await deleteTask(adminDb, ctx, taskId));
    }
  );

  server.registerTool(
    "list_events",
    {
      description: "List expanded calendar events in [range_start, range_end].",
      inputSchema: z.object({
        range_start: z.string().datetime({ offset: true }),
        range_end: z.string().datetime({ offset: true }),
      }),
    },
    async (args) => {
      if (!hasPermissionScope(permissions, "read")) {
        return forbiddenScopeResult("read");
      }
      return jsonResult(await getEvents(adminDb, ctx, args));
    }
  );

  server.registerTool(
    "create_event",
    {
      description: "Create a calendar event (requires create permission).",
      inputSchema: createEventSchema,
    },
    async (args) => {
      if (!hasPermissionScope(permissions, "create")) {
        return forbiddenScopeResult("create");
      }
      return jsonResult(await createEvent(adminDb, ctx, args));
    }
  );

  server.registerTool(
    "update_event",
    {
      description: "Update a calendar event (requires update permission).",
      inputSchema: z.object({
        eventId: z.string().uuid(),
        patch: updateEventSchema,
      }),
    },
    async ({ eventId, patch }) => {
      if (!hasPermissionScope(permissions, "update")) {
        return forbiddenScopeResult("update");
      }
      return jsonResult(await updateEvent(adminDb, ctx, eventId, patch));
    }
  );

  server.registerTool(
    "delete_event",
    {
      description: "Soft-delete an event series or skip one occurrence (requires delete permission).",
      inputSchema: z.object({
        eventId: z.string().uuid(),
        scope: z.enum(["series", "occurrence"]).optional(),
        occurrenceStartAt: z.string().datetime({ offset: true }).optional(),
      }),
    },
    async ({ eventId, scope, occurrenceStartAt }) => {
      if (!hasPermissionScope(permissions, "delete")) {
        return forbiddenScopeResult("delete");
      }
      return jsonResult(
        await deleteEvent(adminDb, ctx, eventId, { scope, occurrenceStartAt })
      );
    }
  );

  server.registerTool(
    "list_reminders",
    {
      description: "List scheduled reminders.",
      inputSchema: z.object({
        status: z
          .enum(["pending", "sent", "snoozed", "cancelled", "failed"])
          .optional(),
      }),
    },
    async (args) => {
      if (!hasPermissionScope(permissions, "read")) {
        return forbiddenScopeResult("read");
      }
      return jsonResult(await getReminders(adminDb, ctx, args));
    }
  );

  server.registerTool(
    "create_reminder",
    {
      description: "Create a reminder (requires create permission).",
      inputSchema: createReminderSchema,
    },
    async (args) => {
      if (!hasPermissionScope(permissions, "create")) {
        return forbiddenScopeResult("create");
      }
      return jsonResult(await createReminder(adminDb, ctx, args));
    }
  );

  server.registerTool(
    "get_calendar",
    {
      description: "Combined calendar payload (events + dated tasks).",
      inputSchema: z.object({
        range_start: z.string().datetime({ offset: true }),
        range_end: z.string().datetime({ offset: true }),
      }),
    },
    async (args) => {
      if (!hasPermissionScope(permissions, "read")) {
        return forbiddenScopeResult("read");
      }
      return jsonResult(await getCalendar(adminDb, ctx, args));
    }
  );

  server.registerTool(
    "find_free_slots",
    {
      description: "Find available time slots across a date window.",
      inputSchema: z.object({
        range_start: z.string().datetime({ offset: true }),
        range_end: z.string().datetime({ offset: true }),
        duration_minutes: z.number().int().min(10).max(720).default(30),
      }),
    },
    async (args) => {
      if (!hasPermissionScope(permissions, "read")) {
        return forbiddenScopeResult("read");
      }
      return jsonResult(await findFreeSlots(adminDb, ctx, args));
    }
  );

  server.registerTool(
    "search_workspace",
    {
      description: "Search across tasks and events.",
      inputSchema: z.object({
        q: z.string().min(1).max(160),
      }),
    },
    async (args) => {
      if (!hasPermissionScope(permissions, "read")) {
        return forbiddenScopeResult("read");
      }
      return jsonResult(await search(adminDb, ctx, args));
    }
  );

  server.registerTool(
    "get_global_events",
    {
      description:
        "Retrieve global holidays, international observances, and personalized regional festivals.",
      inputSchema: z.object({
        start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        country: z.string().optional(),
        state: z.string().optional(),
        district: z.string().optional(),
        q: z.string().optional(),
      }),
    },
    async (args) => {
      if (!hasPermissionScope(permissions, "read")) {
        return forbiddenScopeResult("read");
      }
      const events = await queryPersonalizedGlobalOccurrences({
        userId,
        startDate: args.start_date,
        endDate: args.end_date,
        countryOverride: args.country ?? null,
        stateOverride: args.state ?? null,
        districtOverride: args.district ?? null,
        search: args.q ?? null,
      });
      return jsonResult({ events });
    }
  );

  server.registerTool(
    "list_user_calendars",
    {
      description: "List the user's calendars and shared calendars.",
      inputSchema: z.object({}),
    },
    async () => {
      if (!hasPermissionScope(permissions, "read")) {
        return forbiddenScopeResult("read");
      }
      const { data } = await adminDb
        .from("user_calendars")
        .select("*")
        .eq("user_id", userId)
        .is("deleted_at", null);
      return jsonResult({ calendars: data ?? [] });
    }
  );

  const transport = new WebStandardStreamableHTTPServerTransport({
    enableJsonResponse: true,
  });

  await server.connect(transport);
  const response = await transport.handleRequest(request);

  await recordApiRequest(adminDb, {
    apiKeyId,
    userId,
    method: request.method,
    path,
    statusCode: response.status,
    startedAt,
  });

  return response;
}

export async function POST(request: Request): Promise<Response> {
  return handleMcpHttp(request);
}

export async function GET(request: Request): Promise<Response> {
  return handleMcpHttp(request);
}

export async function DELETE(request: Request): Promise<Response> {
  return handleMcpHttp(request);
}

import { NextResponse } from "next/server";

export async function GET(request: Request): Promise<Response> {
  const origin = new URL(request.url).origin;

  const spec = {
    openapi: "3.1.0",
    info: {
      title: "IN NET Calendar Public API",
      version: "1.0.0",
      description:
        "Programmatic REST & MCP interface for IN NET Calendar (powered by IN NET CREATIONS). Authenticate with a scoped Bearer API key (innet_sk_...). Unlinked self-registered agent keys receive 403 Forbidden until approved by a human user.",
    },
    servers: [{ url: origin }],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "innet_sk_<prefix>_<secret>",
        },
      },
    },
    security: [{ BearerAuth: [] }],
    paths: {
      "/api/v1/tasks": {
        get: {
          summary: "List tasks",
          description: "Requires read scope.",
          parameters: [
            { name: "status", in: "query", schema: { type: "string" } },
            { name: "urgency", in: "query", schema: { type: "string" } },
            { name: "today_only", in: "query", schema: { type: "boolean" } },
            { name: "search", in: "query", schema: { type: "string" } },
          ],
          responses: { "200": { description: "Task list" }, "401": { description: "Unauthorized" }, "403": { description: "Forbidden or unlinked agent" } },
        },
        post: {
          summary: "Create task (supports Idempotency-Key header)",
          description: "Requires create scope.",
          responses: { "201": { description: "Created task + auditLogId" } },
        },
      },
      "/api/v1/tasks/{id}": {
        patch: { summary: "Update task", description: "Requires update scope.", responses: { "200": { description: "Updated task" } } },
        delete: { summary: "Soft-delete task to Trash", description: "Requires delete scope.", responses: { "200": { description: "Soft-deleted task" } } },
      },
      "/api/v1/tasks/{id}/complete": {
        post: { summary: "Complete task", description: "Requires complete scope.", responses: { "200": { description: "Completed task" } } },
      },
      "/api/v1/events": {
        get: {
          summary: "List expanded events in [start, end]",
          description: "Requires read scope.",
          parameters: [
            { name: "start", in: "query", schema: { type: "string", format: "date-time" } },
            { name: "end", in: "query", schema: { type: "string", format: "date-time" } },
          ],
          responses: { "200": { description: "Expanded event occurrences" } },
        },
        post: { summary: "Create event (supports Idempotency-Key)", description: "Requires create scope.", responses: { "201": { description: "Created event" } } },
      },
      "/api/v1/events/{id}": {
        patch: { summary: "Update event", description: "Requires update scope.", responses: { "200": { description: "Updated event" } } },
        delete: { summary: "Soft-delete event or skip one occurrence", description: "Requires delete scope.", responses: { "200": { description: "Deleted event/occurrence" } } },
      },
      "/api/v1/reminders": {
        get: { summary: "List reminders", description: "Requires read scope.", responses: { "200": { description: "Reminder list" } } },
        post: { summary: "Create reminder", description: "Requires create scope.", responses: { "201": { description: "Created reminder" } } },
      },
      "/api/v1/reminders/{id}": {
        patch: { summary: "Update/snooze reminder", description: "Requires update scope.", responses: { "200": { description: "Updated reminder" } } },
        delete: { summary: "Soft-delete reminder", description: "Requires delete scope.", responses: { "200": { description: "Deleted reminder" } } },
      },
      "/api/v1/calendar": {
        get: {
          summary: "Combined calendar feed of expanded events & dated tasks",
          description: "Requires read scope.",
          responses: { "200": { description: "Calendar payload" } },
        },
      },
      "/api/v1/search": {
        get: {
          summary: "Global workspace search",
          description: "Requires read scope.",
          parameters: [{ name: "q", in: "query", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Matching tasks, events, categories, reminders" } },
        },
      },
      "/api/mcp": {
        post: {
          summary: "Remote MCP Streamable HTTP Server endpoint",
          description: "Exposes read/write IN NET Calendar tools via JSON-RPC Streamable HTTP.",
          responses: { "200": { description: "MCP JSON-RPC response" }, "401": { description: "Unauthorized" }, "403": { description: "Unlinked or missing scope" } },
        },
      },
    },
  };

  return NextResponse.json(spec, {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}

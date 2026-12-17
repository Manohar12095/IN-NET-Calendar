import { formatInTimeZone } from "date-fns-tz";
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
  type EnrichedTask,
  type PlanningDb,
} from "@/lib/planning-operations";
import { parseQuickAddLocally } from "@/lib/engines/nlp-parser";
import { findDuplicatePendingReminder } from "@/lib/integrations/reminders";
import type { CommandExecutionResult } from "@/lib/integrations/types";
import type { ExpandedEventOccurrence } from "@/lib/operations/events";

export const BOT_HELP_TEXT = [
  "IN NET Calendar assistant",
  "",
  "Quick add — just send text:",
  "• `Buy groceries tomorrow !high #errands`",
  "• `Team sync on Friday at 3pm`",
  "",
  "Commands:",
  "• `remind me to call Alex at 5pm` — task + reminder",
  "• `event Dentist tomorrow at 10am` — calendar event",
  "• `add <text>` / `todo <text>` — create a task",
  "• `today` or `summary` — today's tasks & events",
  "• `tasks` — open tasks (numbered)",
  "• `agenda` — upcoming events (next 7 days)",
  "• `done 2` or `done call alex` — complete a task",
  "• `delete 2` or `delete call alex` — delete a task",
  "• `search <text>` — search tasks & events",
  "• `help` — show this message",
  "",
  "Tips: use `!emergency`, `!high`, `!medium`, `!low` for urgency, `#tag` for a category, and phrases like `every monday` for recurring items.",
].join("\n");

function formatTaskLine(task: EnrichedTask, index: number, tz: string): string {
  const due = task.due_at
    ? ` · ${formatInTimeZone(new Date(task.due_at), tz, "EEE, MMM d, h:mm a")}`
    : "";
  const urgency =
    task.effective_urgency === "emergency" || task.effective_urgency === "high"
      ? ` · !${task.effective_urgency}`
      : "";
  return `${index + 1}. ${task.title}${due}${urgency}`;
}

function formatEventLine(
  event: ExpandedEventOccurrence,
  index: number,
  tz: string
): string {
  const start = formatInTimeZone(
    new Date(event.start_at),
    tz,
    event.all_day ? "EEE, MMM d" : "EEE, MMM d, h:mm a"
  );
  const location = event.location ? ` · ${event.location}` : "";
  return `${index + 1}. ${event.title} — ${start}${location}`;
}

async function loadOpenTasks(
  db: PlanningDb,
  ctx: ActorContext
): Promise<EnrichedTask[]> {
  const tasks = await getTasks(db, ctx, { limit: 200 });
  return tasks
    .filter((t) => t.status === "todo" || t.status === "in_progress")
    .sort((a, b) => {
      const aDue = a.due_at ? new Date(a.due_at).getTime() : Number.POSITIVE_INFINITY;
      const bDue = b.due_at ? new Date(b.due_at).getTime() : Number.POSITIVE_INFINITY;
      if (aDue !== bDue) return aDue - bDue;
      return (
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
    });
}

function findTaskByRef(tasks: EnrichedTask[], ref: string): EnrichedTask | null {
  const cleaned = ref.trim();
  if (!cleaned) return null;
  const numeric = cleaned.match(/^#?(\d{1,3})$/);
  if (numeric?.[1]) {
    const idx = Number(numeric[1]) - 1;
    if (idx >= 0 && idx < tasks.length) return tasks[idx] ?? null;
  }
  const lower = cleaned.toLowerCase();
  return (
    tasks.find((t) => t.title.toLowerCase() === lower) ??
    tasks.find((t) => t.title.toLowerCase().includes(lower)) ??
    null
  );
}

function toIsoOrNull(value: string | null): string | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

export interface ExecuteCommandParams {
  db: PlanningDb;
  userId: string;
  text: string;
  timezone?: string;
}

/**
 * Execute a chat command (Telegram / WhatsApp / inbound project text) against
 * the user's planning data. Returns a plain-text reply and the action taken.
 */
export async function executeCommand(
  params: ExecuteCommandParams
): Promise<CommandExecutionResult> {
  const raw = params.text.trim();
  if (!raw) {
    return { ok: true, text: BOT_HELP_TEXT, action: "help" };
  }

  const ctx: ActorContext = {
    userId: params.userId,
    actor: "integration",
    timezone: params.timezone,
  };
  const tz = await getUserTimezone(params.db, ctx);

  try {
    const lower = raw.toLowerCase();
    const commandMatch = raw.match(/^\/([a-zA-Z_]+)(?:@\w+)?(?:\s+([\s\S]*))?$/);
    const commandName = commandMatch?.[1]?.toLowerCase() ?? null;
    const commandArgs = (commandMatch?.[2] ?? "").trim();

    // ---- help / start -------------------------------------------------
    if (
      commandName === "help" ||
      commandName === "start" ||
      lower === "help" ||
      lower === "?" ||
      lower === "menu"
    ) {
      return { ok: true, text: BOT_HELP_TEXT, action: "help" };
    }

    // ---- today / summary ---------------------------------------------
    if (
      commandName === "today" ||
      commandName === "summary" ||
      lower === "today" ||
      lower === "summary" ||
      lower === "brief" ||
      lower === "agenda today"
    ) {
      const summary = await getDailySummary(params.db, ctx);
      const lines: string[] = [`Today — ${summary.dateKey}`];
      lines.push(
        `Open today: ${summary.counters.remainingToday} · Completed: ${summary.counters.completedToday} · Overdue: ${summary.counters.overdue}`
      );
      if (summary.todayTasks.length > 0) {
        lines.push("", "Tasks today:");
        summary.todayTasks
          .slice(0, 10)
          .forEach((t, i) => lines.push(formatTaskLine(t, i, tz)));
      }
      if (summary.overdueTasks.length > 0) {
        lines.push("", "Overdue:");
        summary.overdueTasks
          .slice(0, 5)
          .forEach((t, i) =>
            lines.push(
              `${i + 1}. ${t.title}${
                t.due_at
                  ? ` — was due ${formatInTimeZone(new Date(t.due_at), tz, "MMM d, h:mm a")}`
                  : ""
              }`
            )
          );
      }
      if (summary.upcomingEvents.length > 0) {
        lines.push("", "Upcoming events:");
        summary.upcomingEvents
          .slice(0, 5)
          .forEach((e, i) => lines.push(formatEventLine(e, i, tz)));
      }
      if (
        summary.todayTasks.length === 0 &&
        summary.upcomingEvents.length === 0 &&
        summary.overdueTasks.length === 0
      ) {
        lines.push("", "Nothing scheduled. Enjoy the clear day!");
      }
      return { ok: true, text: lines.join("\n"), action: "summary" };
    }

    // ---- tasks list ---------------------------------------------------
    if (
      commandName === "tasks" ||
      commandName === "list" ||
      lower === "tasks" ||
      lower === "open tasks" ||
      lower === "list tasks"
    ) {
      const tasks = await loadOpenTasks(params.db, ctx);
      if (tasks.length === 0) {
        return { ok: true, text: "No open tasks. 🎉", action: "tasks" };
      }
      const lines = ["Open tasks:"];
      tasks.slice(0, 15).forEach((t, i) => lines.push(formatTaskLine(t, i, tz)));
      if (tasks.length > 15) lines.push(`…and ${tasks.length - 15} more.`);
      lines.push("", "Complete one with `done <number>`.");
      return { ok: true, text: lines.join("\n"), action: "tasks" };
    }

    // ---- agenda / upcoming events -------------------------------------
    if (
      commandName === "agenda" ||
      commandName === "events" ||
      commandName === "upcoming" ||
      lower === "agenda" ||
      lower === "events" ||
      lower === "upcoming"
    ) {
      const now = new Date();
      const events = await getEvents(params.db, ctx, {
        range_start: now.toISOString(),
        range_end: new Date(now.getTime() + 7 * 86_400_000).toISOString(),
      });
      if (events.length === 0) {
        return {
          ok: true,
          text: "No upcoming events in the next 7 days.",
          action: "agenda",
        };
      }
      const lines = ["Upcoming events (next 7 days):"];
      events.slice(0, 15).forEach((e, i) => lines.push(formatEventLine(e, i, tz)));
      return { ok: true, text: lines.join("\n"), action: "agenda" };
    }

    // ---- remind -------------------------------------------------------
    const remindMatch = raw.match(/^remind(?:\s+me)?(?:\s+(?:to|that|about))?\s+([\s\S]+)$/i);
    if (remindMatch?.[1]) {
      const body = remindMatch[1].trim();
      const parsed = parseQuickAddLocally(body, tz);
      const remindAtIso = toIsoOrNull(parsed.dueAt);
      if (!remindAtIso) {
        return {
          ok: false,
          text: "When should I remind you? Try: `remind me to call Alex at 5pm` or `remind me to submit report tomorrow at 9am`.",
          action: "remind",
        };
      }
      if (Date.parse(remindAtIso) <= Date.now()) {
        return {
          ok: false,
          text: "That reminder time is in the past. Please pick a future time.",
          action: "remind",
        };
      }
      const title =
        parsed.title.replace(/^to\s+/i, "").trim().slice(0, 200) ||
        body.slice(0, 200);
      const createdTask = await createTask(params.db, ctx, {
        title,
        due_at: remindAtIso,
        due_time_set: true,
        urgency: parsed.urgency,
        urgency_is_manual: parsed.urgencyIsManual,
        ...(parsed.rrule ? { rrule: parsed.rrule } : {}),
        tags: ["reminder", "chat"],
      });
      const existingReminder = await findDuplicatePendingReminder({
        db: params.db,
        userId: params.userId,
        taskId: createdTask.task.id,
        remindAt: remindAtIso,
        channel: "push",
      });
      if (!existingReminder) {
        await createReminder(params.db, ctx, {
          task_id: createdTask.task.id,
          remind_at: remindAtIso,
          channel: "push",
        });
      }
      const when = formatInTimeZone(
        new Date(remindAtIso),
        tz,
        "EEE, MMM d 'at' h:mm a"
      );
      return {
        ok: true,
        text: `⏰ Reminder set for ${when}: ${title}\nI'll notify you on your connected channels.`,
        action: "remind",
        entityId: createdTask.task.id,
        entityType: "task",
      };
    }

    // ---- explicit add / todo / task -----------------------------------
    const addMatch = raw.match(/^(?:add|todo|task)\s+([\s\S]+)$/i);
    if (commandName === "add" || addMatch) {
      const body = (commandName === "add" ? commandArgs : addMatch?.[1] ?? "").trim();
      if (!body) {
        return {
          ok: false,
          text: "Tell me what to add, e.g. `add Pay electricity bill tomorrow at 6pm`.",
          action: "create_task",
        };
      }
      return createTaskFromText({ db: params.db, ctx, tz, text: body });
    }

    // ---- event --------------------------------------------------------
    const eventMatch = raw.match(/^(?:event|meeting|appointment)\s+([\s\S]+)$/i);
    if (commandName === "event" || eventMatch) {
      const body = (
        commandName === "event" ? commandArgs : eventMatch?.[1] ?? ""
      ).trim();
      if (!body) {
        return {
          ok: false,
          text: "Try: `event Team sync tomorrow at 3pm`.",
          action: "create_event",
        };
      }
      const parsed = parseQuickAddLocally(body, tz);
      const startIso = toIsoOrNull(parsed.dueAt);
      if (!startIso) {
        return {
          ok: false,
          text: "I need a date/time for the event. Try: `event Team sync tomorrow at 3pm`.",
          action: "create_event",
        };
      }
      const endIso = new Date(
        new Date(startIso).getTime() + 60 * 60_000
      ).toISOString();
      const title = parsed.title.slice(0, 200) || body.slice(0, 200);
      const created = await createEvent(params.db, ctx, {
        title,
        start_at: startIso,
        end_at: endIso,
        ...(parsed.rrule ? { rrule: parsed.rrule } : {}),
        timezone: tz,
      });
      const when = formatInTimeZone(
        new Date(startIso),
        tz,
        "EEE, MMM d 'at' h:mm a"
      );
      return {
        ok: true,
        text: `📅 Event created: ${title} — ${when}`,
        action: "create_event",
        entityId: created.event.id,
        entityType: "event",
      };
    }

    // ---- done / complete ---------------------------------------------
    const doneMatch = raw.match(
      /^(?:done|complete|completed|finish|finished)(?:\s+task)?(?:\s+([\s\S]+))?$/i
    );
    if (doneMatch) {
      const ref = (doneMatch[1] ?? "").trim();
      if (!ref) {
        return {
          ok: false,
          text: "Which task? Use `tasks` to see numbers, then `done 2` or `done <task name>`.",
          action: "complete",
        };
      }
      const tasks = await loadOpenTasks(params.db, ctx);
      const target = findTaskByRef(tasks, ref);
      if (!target) {
        return {
          ok: false,
          text: `I couldn't find an open task matching “${ref}”. Send \`tasks\` to see the numbered list.`,
          action: "complete",
        };
      }
      await completeTask(params.db, ctx, target.id);
      return {
        ok: true,
        text: `✅ Completed: ${target.title}`,
        action: "complete",
        entityId: target.id,
        entityType: "task",
      };
    }

    // ---- delete -------------------------------------------------------
    const deleteMatch = raw.match(
      /^(?:delete|remove|cancel)(?:\s+task)?\s+([\s\S]+)$/i
    );
    if (deleteMatch?.[1]) {
      const ref = deleteMatch[1].trim();
      const tasks = await loadOpenTasks(params.db, ctx);
      const target = findTaskByRef(tasks, ref);
      if (!target) {
        return {
          ok: false,
          text: `I couldn't find an open task matching “${ref}”.`,
          action: "delete",
        };
      }
      await deleteTask(params.db, ctx, target.id);
      return {
        ok: true,
        text: `🗑️ Deleted (moved to Trash): ${target.title}`,
        action: "delete",
        entityId: target.id,
        entityType: "task",
      };
    }

    // ---- search -------------------------------------------------------
    const searchMatch = raw.match(/^(?:search|find)\s+([\s\S]+)$/i);
    if (searchMatch?.[1]) {
      const term = searchMatch[1].trim();
      const results = await search(params.db, ctx, { q: term });
      const lines: string[] = [`Search results for “${term}”:`];
      if (results.tasks.length === 0 && results.events.length === 0) {
        lines.push("No matches found.");
        return { ok: true, text: lines.join("\n"), action: "search" };
      }
      if (results.tasks.length > 0) {
        lines.push("", "Tasks:");
        results.tasks
          .slice(0, 5)
          .forEach((t, i) => lines.push(formatTaskLine(t, i, tz)));
      }
      if (results.events.length > 0) {
        lines.push("", "Events:");
        results.events.slice(0, 5).forEach((e, i) => {
          const start = formatInTimeZone(
            new Date(e.start_at),
            tz,
            "EEE, MMM d, h:mm a"
          );
          lines.push(`${i + 1}. ${e.title} — ${start}`);
        });
      }
      return { ok: true, text: lines.join("\n"), action: "search" };
    }

    // ---- default: quick-add a task -----------------------------------
    const body = commandName ? commandArgs : raw;
    if (!body) {
      return { ok: true, text: BOT_HELP_TEXT, action: "help" };
    }
    return createTaskFromText({ db: params.db, ctx, tz, text: body });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected error";
    return {
      ok: false,
      text: `Sorry, something went wrong: ${message.slice(0, 300)}`,
    };
  }
}

async function createTaskFromText(params: {
  db: PlanningDb;
  ctx: ActorContext;
  tz: string;
  text: string;
}): Promise<CommandExecutionResult> {
  const parsed = parseQuickAddLocally(params.text, params.tz);
  const dueIso = toIsoOrNull(parsed.dueAt);
  const title = parsed.title.slice(0, 200) || params.text.slice(0, 200);
  const created = await createTask(params.db, params.ctx, {
    title,
    ...(dueIso ? { due_at: dueIso, due_time_set: parsed.dueTimeSet } : {}),
    urgency: parsed.urgency,
    urgency_is_manual: parsed.urgencyIsManual,
    ...(parsed.rrule ? { rrule: parsed.rrule } : {}),
    tags: ["chat"],
  });
  const dueLabel = dueIso
    ? ` — due ${formatInTimeZone(new Date(dueIso), params.tz, "EEE, MMM d, h:mm a")}`
    : "";
  const urgencyLabel = parsed.urgencyIsManual ? ` (${parsed.urgency})` : "";
  return {
    ok: true,
    text: `✅ Task added: ${title}${dueLabel}${urgencyLabel}`,
    action: "create_task",
    entityId: created.task.id,
    entityType: "task",
  };
}

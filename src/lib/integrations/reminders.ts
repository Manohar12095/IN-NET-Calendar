import type { PlanningDb } from "@/lib/planning-operations";

export interface ReminderSnapshot {
  id: string;
  user_id: string;
  task_id: string | null;
  event_id: string | null;
  remind_at: string;
  offset_minutes: number | null;
  channel: string;
  status: string;
  snoozed_until: string | null;
  sent_at: string | null;
  created_at: string;
  deleted_at: string | null;
}

/**
 * When a task is created with a due date, the planning engine automatically
 * schedules default reminders (e.g. "on the day" at the due time). Chat and
 * inbound reminder flows also call `createReminder`; this lookup prevents a
 * duplicate pending reminder for the same task, time and channel.
 */
export async function findDuplicatePendingReminder(params: {
  db: PlanningDb;
  userId: string;
  taskId: string;
  remindAt: string;
  channel: "push" | "email" | "in_app";
  toleranceMs?: number;
}): Promise<ReminderSnapshot | null> {
  const target = Date.parse(params.remindAt);
  if (!Number.isFinite(target)) return null;
  const tolerance = params.toleranceMs ?? 60_000;
  const start = new Date(target - tolerance).toISOString();
  const end = new Date(target + tolerance).toISOString();

  const { data, error } = await params.db
    .from("reminders")
    .select("*")
    .eq("user_id", params.userId)
    .eq("task_id", params.taskId)
    .eq("channel", params.channel)
    .eq("status", "pending")
    .is("deleted_at", null)
    .gte("remind_at", start)
    .lte("remind_at", end)
    .limit(1);

  if (error || !data || data.length === 0) return null;
  return data[0] as unknown as ReminderSnapshot;
}

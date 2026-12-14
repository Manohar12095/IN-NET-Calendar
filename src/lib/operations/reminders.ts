import {
  createReminderSchema,
  updateReminderSchema,
} from "@/lib/schemas/reminder";
import {
  type ActorContext,
  type PlanningDb,
  recordAuditLog,
} from "@/lib/operations/audit";
import type { ReminderRow } from "@/types/database";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export async function getReminders(
  db: PlanningDb,
  ctx: ActorContext,
  options?: {
    task_id?: string;
    event_id?: string;
    status?: ReminderRow["status"];
    only_deleted?: boolean;
  }
): Promise<ReminderRow[]> {
  let builder = db
    .from("reminders")
    .select("*")
    .eq("user_id", ctx.userId);

  if (options?.only_deleted) {
    const cutoffIso = new Date(Date.now() - THIRTY_DAYS_MS).toISOString();
    builder = builder.not("deleted_at", "is", null).gte("deleted_at", cutoffIso);
  } else {
    builder = builder.is("deleted_at", null);
  }

  if (options?.task_id) builder = builder.eq("task_id", options.task_id);
  if (options?.event_id) builder = builder.eq("event_id", options.event_id);
  if (options?.status) builder = builder.eq("status", options.status);

  const { data, error } = await builder.order("remind_at", { ascending: true });
  if (error) {
    throw new Error(`Failed to fetch reminders: ${error.message}`);
  }
  return data ?? [];
}

export async function createReminder(
  db: PlanningDb,
  ctx: ActorContext,
  rawInput: unknown
): Promise<{ reminder: ReminderRow; auditLogId: string | null }> {
  const input = createReminderSchema.parse(rawInput);

  if (input.task_id) {
    const { data: task } = await db
      .from("tasks")
      .select("id")
      .eq("id", input.task_id)
      .eq("user_id", ctx.userId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!task) throw new Error("Referenced task not found");
  }

  if (input.event_id) {
    const { data: ev } = await db
      .from("events")
      .select("id")
      .eq("id", input.event_id)
      .eq("user_id", ctx.userId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!ev) throw new Error("Referenced event not found");
  }

  const { data, error } = await db
    .from("reminders")
    .insert({
      user_id: ctx.userId,
      task_id: input.task_id ?? null,
      event_id: input.event_id ?? null,
      remind_at: input.remind_at,
      offset_minutes: input.offset_minutes ?? null,
      channel: input.channel,
      status: "pending",
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create reminder: ${error?.message ?? "unknown"}`);
  }

  const auditLogId = await recordAuditLog(ctx, {
    entityType: "reminder",
    entityId: data.id,
    action: "create",
    before: null,
    after: data as unknown as Record<string, unknown>,
  });

  return { reminder: data, auditLogId };
}

export async function updateReminder(
  db: PlanningDb,
  ctx: ActorContext,
  reminderId: string,
  rawInput: unknown
): Promise<{ reminder: ReminderRow; auditLogId: string | null }> {
  const input = updateReminderSchema.parse(rawInput);

  const { data: before } = await db
    .from("reminders")
    .select("*")
    .eq("id", reminderId)
    .eq("user_id", ctx.userId)
    .maybeSingle();

  if (!before) {
    throw new Error("Reminder not found");
  }

  const { data: updated, error } = await db
    .from("reminders")
    .update({
      ...(input.remind_at !== undefined ? { remind_at: input.remind_at } : {}),
      ...(input.offset_minutes !== undefined
        ? { offset_minutes: input.offset_minutes }
        : {}),
      ...(input.channel !== undefined ? { channel: input.channel } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.snoozed_until !== undefined
        ? { snoozed_until: input.snoozed_until }
        : {}),
    })
    .eq("id", reminderId)
    .eq("user_id", ctx.userId)
    .select("*")
    .single();

  if (error || !updated) {
    throw new Error(`Failed to update reminder: ${error?.message ?? ""}`);
  }

  const auditLogId = await recordAuditLog(ctx, {
    entityType: "reminder",
    entityId: updated.id,
    action: "update",
    before: before as unknown as Record<string, unknown>,
    after: updated as unknown as Record<string, unknown>,
  });

  return { reminder: updated, auditLogId };
}

export async function deleteReminder(
  db: PlanningDb,
  ctx: ActorContext,
  reminderId: string
): Promise<{ reminder: ReminderRow; auditLogId: string | null }> {
  const { data: before } = await db
    .from("reminders")
    .select("*")
    .eq("id", reminderId)
    .eq("user_id", ctx.userId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!before) {
    throw new Error("Reminder not found");
  }

  const { data: updated, error } = await db
    .from("reminders")
    .update({ deleted_at: new Date().toISOString(), status: "cancelled" })
    .eq("id", reminderId)
    .eq("user_id", ctx.userId)
    .select("*")
    .single();

  if (error || !updated) {
    throw new Error(`Failed to delete reminder: ${error?.message ?? ""}`);
  }

  const auditLogId = await recordAuditLog(ctx, {
    entityType: "reminder",
    entityId: updated.id,
    action: "delete",
    before: before as unknown as Record<string, unknown>,
    after: updated as unknown as Record<string, unknown>,
  });

  return { reminder: updated, auditLogId };
}

export async function restoreReminder(
  db: PlanningDb,
  ctx: ActorContext,
  reminderId: string
): Promise<{ reminder: ReminderRow; auditLogId: string | null }> {
  const { data: before } = await db
    .from("reminders")
    .select("*")
    .eq("id", reminderId)
    .eq("user_id", ctx.userId)
    .not("deleted_at", "is", null)
    .maybeSingle();

  if (!before) {
    throw new Error("Deleted reminder not found");
  }

  if (Date.now() - new Date(before.deleted_at!).getTime() > THIRTY_DAYS_MS) {
    throw new Error("Reminder exceeded the 30-day trash retention window");
  }

  const { data: updated, error } = await db
    .from("reminders")
    .update({ deleted_at: null, status: "pending" })
    .eq("id", reminderId)
    .eq("user_id", ctx.userId)
    .select("*")
    .single();

  if (error || !updated) {
    throw new Error(`Failed to restore reminder: ${error?.message ?? ""}`);
  }

  const auditLogId = await recordAuditLog(ctx, {
    entityType: "reminder",
    entityId: updated.id,
    action: "restore",
    before: before as unknown as Record<string, unknown>,
    after: updated as unknown as Record<string, unknown>,
  });

  return { reminder: updated, auditLogId };
}

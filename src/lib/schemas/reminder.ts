import { z } from "zod";

export const reminderChannelEnum = z.enum(["push", "email", "in_app"]);
export const reminderStatusEnum = z.enum([
  "pending",
  "sent",
  "snoozed",
  "cancelled",
  "failed",
]);

export const createReminderSchema = z
  .object({
    task_id: z.string().uuid().nullable().optional(),
    event_id: z.string().uuid().nullable().optional(),
    remind_at: z.string().datetime({ offset: true }),
    offset_minutes: z.number().int().min(0).max(43200).nullable().optional(),
    channel: reminderChannelEnum.optional().default("push"),
  })
  .strict()
  .refine((v) => Boolean(v.task_id || v.event_id), {
    message: "Reminder must reference a task_id or event_id",
  });

export type CreateReminderInput = z.infer<typeof createReminderSchema>;

export const updateReminderSchema = z
  .object({
    remind_at: z.string().datetime({ offset: true }).optional(),
    offset_minutes: z.number().int().min(0).max(43200).nullable().optional(),
    channel: reminderChannelEnum.optional(),
    status: reminderStatusEnum.optional(),
    snoozed_until: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update",
  });

export type UpdateReminderInput = z.infer<typeof updateReminderSchema>;

export const snoozeReminderSchema = z
  .object({
    snooze_minutes: z.number().int().min(5).max(10080),
  })
  .strict();

export const pushSubscriptionSchema = z
  .object({
    endpoint: z.string().url().max(1024),
    keys: z
      .object({
        p256dh: z.string().min(10).max(512),
        auth: z.string().min(6).max(512),
      })
      .strict(),
  })
  .strict();

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

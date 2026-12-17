import { z } from "zod";
import { validateRRule } from "@/lib/engines/recurrence";

export const taskStatusEnum = z.enum([
  "todo",
  "in_progress",
  "completed",
  "cancelled",
]);

export const taskUrgencyEnum = z.enum(["emergency", "high", "medium", "low"]);

const CONTROL_CHAR_REGEX = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;

const taskRruleField = z
  .string()
  .trim()
  .max(500)
  .nullable()
  .optional()
  .refine(
    (value) => !value || validateRRule(value).valid,
    "Recurrence rule (RRULE) is invalid"
  );

export const createTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Task title is required")
      .max(200, "Title must be 200 characters or fewer")
      .refine((v) => !CONTROL_CHAR_REGEX.test(v), "Invalid characters in title"),
    description: z.string().trim().max(5000).nullable().optional(),
    due_at: z.string().datetime({ offset: true }).nullable().optional(),
    due_time_set: z.boolean().optional().default(false),
    status: taskStatusEnum.optional().default("todo"),
    urgency: taskUrgencyEnum.optional().default("medium"),
    urgency_is_manual: z.boolean().optional().default(false),
    importance: z.boolean().optional().default(false),
    category_id: z.string().uuid().nullable().optional(),
    estimated_minutes: z
      .number()
      .int()
      .min(1)
      .max(24 * 60)
      .nullable()
      .optional(),
    parent_task_id: z.string().uuid().nullable().optional(),
    rrule: taskRruleField,
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    depends_on: z.array(z.string().uuid()).max(20).optional(),
  })
  .strict();

export type CreateTaskInput = z.infer<typeof createTaskSchema>;

export const updateTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Task title is required")
      .max(200)
      .refine((v) => !CONTROL_CHAR_REGEX.test(v), "Invalid characters in title")
      .optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    due_at: z.string().datetime({ offset: true }).nullable().optional(),
    due_time_set: z.boolean().optional(),
    status: taskStatusEnum.optional(),
    urgency: taskUrgencyEnum.optional(),
    urgency_is_manual: z.boolean().optional(),
    importance: z.boolean().optional(),
    category_id: z.string().uuid().nullable().optional(),
    estimated_minutes: z
      .number()
      .int()
      .min(1)
      .max(24 * 60)
      .nullable()
      .optional(),
    parent_task_id: z.string().uuid().nullable().optional(),
    rrule: taskRruleField,
    rrule_exceptions: z
      .array(z.string().datetime({ offset: true }))
      .nullable()
      .optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    depends_on: z.array(z.string().uuid()).max(20).optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update",
  });

export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export const taskQuerySchema = z.object({
  status: taskStatusEnum.optional(),
  urgency: taskUrgencyEnum.optional(),
  category_id: z.string().uuid().optional(),
  include_deleted: z.boolean().optional().default(false),
  only_deleted: z.boolean().optional().default(false),
  smart_list: z
    .enum(["overdue", "today", "this_week", "no_deadline", "completed"])
    .optional(),
  search: z.string().trim().max(120).optional(),
  limit: z.number().int().min(1).max(200).optional().default(100),
});

export type TaskQueryInput = z.infer<typeof taskQuerySchema>;

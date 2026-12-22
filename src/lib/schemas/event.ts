import { z } from "zod";
import { validateRRule } from "@/lib/engines/recurrence";
import { timezoneSchema } from "@/lib/schemas/profile";

const CONTROL_CHAR_REGEX = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

const rruleField = z
  .string()
  .trim()
  .max(500)
  .nullable()
  .optional()
  .refine(
    (value) => !value || validateRRule(value).valid,
    "Recurrence rule (RRULE) is invalid"
  );

export const createEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Event title is required")
      .max(200)
      .refine((v) => !CONTROL_CHAR_REGEX.test(v), "Invalid characters in title"),
    description: z.string().trim().max(5000).nullable().optional(),
    start_at: z.string().datetime({ offset: true }),
    end_at: z.string().datetime({ offset: true }).nullable().optional(),
    all_day: z.boolean().optional().default(false),
    location: z.string().trim().max(300).nullable().optional(),
    category_id: z.string().uuid().nullable().optional(),
    color: z
      .string()
      .regex(HEX_COLOR_REGEX, "Color must be a 6-digit hex code")
      .nullable()
      .optional(),
    notes: z.string().trim().max(10000).nullable().optional(),
    rrule: rruleField,
    rrule_exceptions: z
      .array(z.string().datetime({ offset: true }))
      .nullable()
      .optional(),
    timezone: timezoneSchema.optional(),
    task_id: z.string().uuid().nullable().optional(),
    calendar_id: z.string().uuid().nullable().optional(),
    availability: z.enum(["busy", "free", "tentative", "out_of_office"]).optional(),
    visibility: z.enum(["default", "public", "private"]).optional(),
    meeting_link: z
      .string()
      .trim()
      .max(512)
      .refine((v) => v.startsWith("https://") || v.startsWith("http://"), "Meeting link must be http(s)")
      .nullable()
      .optional(),
  })
  .strict()
  .refine(
    (obj) =>
      !obj.end_at ||
      new Date(obj.end_at).getTime() >= new Date(obj.start_at).getTime(),
    {
      message: "End time must be at or after the start time",
      path: ["end_at"],
    }
  );

export type CreateEventInput = z.infer<typeof createEventSchema>;

export const updateEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .refine((v) => !CONTROL_CHAR_REGEX.test(v), "Invalid characters in title")
      .optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    start_at: z.string().datetime({ offset: true }).optional(),
    end_at: z.string().datetime({ offset: true }).nullable().optional(),
    all_day: z.boolean().optional(),
    location: z.string().trim().max(300).nullable().optional(),
    category_id: z.string().uuid().nullable().optional(),
    color: z
      .string()
      .regex(HEX_COLOR_REGEX, "Color must be a 6-digit hex code")
      .nullable()
      .optional(),
    notes: z.string().trim().max(10000).nullable().optional(),
    rrule: rruleField,
    rrule_exceptions: z
      .array(z.string().datetime({ offset: true }))
      .nullable()
      .optional(),
    timezone: timezoneSchema.optional(),
    task_id: z.string().uuid().nullable().optional(),
    calendar_id: z.string().uuid().nullable().optional(),
    availability: z.enum(["busy", "free", "tentative", "out_of_office"]).optional(),
    visibility: z.enum(["default", "public", "private"]).optional(),
    meeting_link: z
      .string()
      .trim()
      .max(512)
      .refine((v) => v.startsWith("https://") || v.startsWith("http://"), "Meeting link must be http(s)")
      .nullable()
      .optional(),
    edit_scope: z.enum(["series", "occurrence", "future"]).optional(),
    occurrence_start_at: z.string().datetime({ offset: true }).optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update",
  });

export type UpdateEventInput = z.infer<typeof updateEventSchema>;

export const eventRangeQuerySchema = z.object({
  range_start: z.string().datetime({ offset: true }),
  range_end: z.string().datetime({ offset: true }),
  category_id: z.string().uuid().optional(),
  include_deleted: z.boolean().optional().default(false),
});

export type EventRangeQueryInput = z.infer<typeof eventRangeQuerySchema>;

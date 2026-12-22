import { z } from "zod";

export const themeEnum = z.enum(["light", "dark", "system"]);
export const weekStartEnum = z.enum(["monday", "sunday", "saturday"]);
export const timeFormatEnum = z.enum(["12h", "24h"]);
export const defaultViewEnum = z.enum([
  "day",
  "work_week",
  "week",
  "month",
  "year",
  "agenda",
  "schedule",
  "list",
  "custom_range",
]);
export const densityEnum = z.enum(["compact", "comfortable"]);

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

export const urgencyColorsSchema = z
  .object({
    emergency: z.string().regex(HEX_COLOR_REGEX),
    high: z.string().regex(HEX_COLOR_REGEX),
    medium: z.string().regex(HEX_COLOR_REGEX),
    low: z.string().regex(HEX_COLOR_REGEX),
  })
  .strict();

export const urgencyThresholdsSchema = z
  .object({
    emergencyHours: z.number().int().min(1).max(168),
    highHours: z.number().int().min(2).max(336),
    mediumHours: z.number().int().min(4).max(720),
  })
  .strict();

export const aiAutoApplySchema = z
  .object({
    create: z.boolean().optional(),
    update: z.boolean().optional(),
    complete: z.boolean().optional(),
    delete: z.boolean().optional(),
  })
  .strict();

export const settingsUpdateSchema = z
  .object({
    theme: themeEnum.optional(),
    week_start: weekStartEnum.optional(),
    time_format: timeFormatEnum.optional(),
    default_view: defaultViewEnum.optional(),
    accent_color: z
      .string()
      .regex(HEX_COLOR_REGEX, "Accent color must be a 6-digit hex code")
      .optional(),
    quiet_hours_start: z
      .union([z.string().regex(TIME_HHMM_REGEX), z.null()])
      .optional(),
    quiet_hours_end: z
      .union([z.string().regex(TIME_HHMM_REGEX), z.null()])
      .optional(),
    dashboard_widgets: z
      .array(
        z.enum([
          "today_tasks",
          "upcoming",
          "calendar_mini",
          "timeline",
          "carried_forward",
          "ai_daily_plan",
          "productivity",
        ])
      )
      .min(1)
      .max(10)
      .optional(),
    ai_auto_apply: aiAutoApplySchema.optional(),
    reduced_motion: z.boolean().optional(),
    urgency_colors: urgencyColorsSchema.optional(),
    density: densityEnum.optional(),
    urgency_thresholds: urgencyThresholdsSchema.optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one setting to update",
  });

export type SettingsUpdateInput = z.infer<typeof settingsUpdateSchema>;

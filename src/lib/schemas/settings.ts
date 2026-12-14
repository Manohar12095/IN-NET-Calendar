import { z } from "zod";

export const themeEnum = z.enum(["light", "dark", "system"]);
export const weekStartEnum = z.enum(["monday", "sunday", "saturday"]);
export const timeFormatEnum = z.enum(["12h", "24h"]);
export const defaultViewEnum = z.enum(["month", "week", "day", "agenda"]);

export const settingsUpdateSchema = z
  .object({
    theme: themeEnum.optional(),
    week_start: weekStartEnum.optional(),
    time_format: timeFormatEnum.optional(),
    default_view: defaultViewEnum.optional(),
    accent_color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, "Accent color must be a 6-digit hex code")
      .optional(),
    reduced_motion: z.boolean().optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one setting to update",
  });

export type SettingsUpdateInput = z.infer<typeof settingsUpdateSchema>;

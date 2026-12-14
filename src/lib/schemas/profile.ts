import { z } from "zod";

const CONTROL_CHAR_REGEX = /[\x00-\x1f\x7f]/;

export function isValidTimeZone(tz: string): boolean {
  if (!tz || tz.trim().length === 0) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function getSupportedTimeZones(): string[] {
  if (typeof Intl.supportedValuesOf === "function") {
    return Intl.supportedValuesOf("timeZone");
  }
  return ["UTC"];
}

export function isSafeHttpsUrl(value: string): boolean {
  if (value.length > 512 || CONTROL_CHAR_REGEX.test(value)) {
    return false;
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

export const timezoneSchema = z
  .string()
  .trim()
  .min(1, "Timezone is required")
  .max(64, "Timezone identifier is too long")
  .refine((tz) => !CONTROL_CHAR_REGEX.test(tz), "Invalid timezone characters")
  .refine(isValidTimeZone, "Select a valid IANA timezone");

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(80, "Name must be 80 characters or fewer")
  .refine(
    (name) => !CONTROL_CHAR_REGEX.test(name),
    "Name contains invalid control characters"
  );

export const profileOnboardingSchema = z
  .object({
    name: displayNameSchema,
    timezone: timezoneSchema,
  })
  .strict();

export type ProfileOnboardingInput = z.infer<typeof profileOnboardingSchema>;

export const profileUpdateSchema = z
  .object({
    name: displayNameSchema,
    timezone: timezoneSchema,
    avatar_url: z
      .union([
        z
          .string()
          .trim()
          .refine(isSafeHttpsUrl, "Avatar URL must be a valid https:// URL"),
        z.literal(""),
        z.null(),
      ])
      .optional(),
  })
  .strict();

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

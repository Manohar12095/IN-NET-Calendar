import { z } from "zod";

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export const createCategorySchema = z
  .object({
    name: z.string().trim().min(1, "Category name is required").max(50),
    color: z
      .string()
      .regex(HEX_COLOR_REGEX, "Color must be a 6-digit hex code")
      .default("#6366f1"),
    icon: z.string().trim().max(40).nullable().optional(),
    visible: z.boolean().optional().default(true),
  })
  .strict();

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(50).optional(),
    color: z
      .string()
      .regex(HEX_COLOR_REGEX, "Color must be a 6-digit hex code")
      .optional(),
    icon: z.string().trim().max(40).nullable().optional(),
    visible: z.boolean().optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update",
  });

export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

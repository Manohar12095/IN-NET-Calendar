import { z } from "zod";
import { taskStatusEnum, taskUrgencyEnum } from "@/lib/schemas/task";

export const smartListIdEnum = z.enum([
  "overdue",
  "today",
  "this_week",
  "no_deadline",
  "completed",
]);

export const searchQuerySchema = z.object({
  q: z.string().trim().max(160).optional().default(""),
  type: z.enum(["all", "tasks", "events"]).optional().default("all"),
  status: taskStatusEnum.optional(),
  urgency: taskUrgencyEnum.optional(),
  category_id: z.string().uuid().optional(),
  date_from: z.string().datetime({ offset: true }).optional(),
  date_to: z.string().datetime({ offset: true }).optional(),
});

export type SearchQueryInput = z.infer<typeof searchQuerySchema>;

export const createSavedFilterSchema = z
  .object({
    name: z.string().trim().min(1, "Filter name is required").max(60),
    query_json: searchQuerySchema,
    is_pinned: z.boolean().optional().default(false),
  })
  .strict();

export type CreateSavedFilterInput = z.infer<typeof createSavedFilterSchema>;

import { z } from "zod";

export const permissionScopesSchema = z
  .object({
    read: z.boolean().default(true),
    create: z.boolean().default(false),
    update: z.boolean().default(false),
    complete: z.boolean().default(false),
    delete: z.boolean().default(false),
  })
  .strict();

export type PermissionScopesInput = z.infer<typeof permissionScopesSchema>;

export const createApiKeySchema = z
  .object({
    name: z.string().trim().min(1, "Key name is required").max(80),
    permissions: permissionScopesSchema.optional(),
    expires_in_days: z.number().int().min(1).max(3650).nullable().optional(),
  })
  .strict();

export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;

export const createAccessLinkSchema = z
  .object({
    label: z.string().trim().max(80).nullable().optional(),
    permissions: permissionScopesSchema,
    expires_in_hours: z.number().int().min(1).max(720).optional().default(24),
  })
  .strict();

export type CreateAccessLinkInput = z.infer<typeof createAccessLinkSchema>;

export const redeemAccessLinkSchema = z
  .object({
    token: z.string().trim().min(12, "Access link token is required").max(256),
    agent_name: z
      .string()
      .trim()
      .min(1, "Agent display name is required")
      .max(80)
      .optional()
      .default("Connected Agent"),
    agent_description: z.string().trim().max(300).nullable().optional(),
  })
  .strict();

export type RedeemAccessLinkInput = z.infer<typeof redeemAccessLinkSchema>;

export const selfRegisterAgentSchema = z
  .object({
    display_name: z
      .string()
      .trim()
      .min(2, "Agent name must be at least 2 characters")
      .max(80),
    description: z.string().trim().max(400).nullable().optional(),
  })
  .strict();

export type SelfRegisterAgentInput = z.infer<typeof selfRegisterAgentSchema>;

export const linkAgentAccountSchema = z
  .object({
    agent_account_id: z.string().uuid(),
    permissions: permissionScopesSchema,
  })
  .strict();

export type LinkAgentAccountInput = z.infer<typeof linkAgentAccountSchema>;

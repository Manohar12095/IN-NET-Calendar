import { z } from "zod";
import { getSiteUrl } from "@/lib/integrations/catalog";
import {
  deleteProjectWebhook,
  updateProjectWebhook,
} from "@/lib/integrations/projects";
import { noStoreJson, verifySameOriginMutation } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string; webhookId: string }>;
}

const patchSchema = z
  .object({
    url: z.string().trim().min(10).max(1024).optional(),
    events: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    enabled: z.boolean().optional(),
    description: z.string().trim().max(200).nullable().optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update",
  });

function statusFor(message: string): number {
  return message.toLowerCase().includes("not found") ? 404 : 400;
}

export async function PATCH(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const auth = await requireHumanJsonMutation(request, "integrations:webhooks:update", 40);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx, body } = auth.value;
    const { id, webhookId } = await context.params;
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return noStoreJson(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const siteUrl = getSiteUrl(new URL(request.url).origin);
    try {
      const project = await updateProjectWebhook({
        db,
        userId: ctx.userId,
        projectId: id,
        webhookId,
        siteUrl,
        patch: parsed.data,
      });
      return noStoreJson({ project });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to update webhook";
      return noStoreJson({ error: message }, { status: statusFor(message) });
    }
  } catch (err) {
    return handleOperationError(err, "Failed to update outbound webhook.");
  }
}

export async function DELETE(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const auth = await requireHumanSession("integrations:webhooks:delete", 40);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx } = auth.value;
    const { id, webhookId } = await context.params;
    const siteUrl = getSiteUrl(new URL(request.url).origin);
    try {
      const project = await deleteProjectWebhook({
        db,
        userId: ctx.userId,
        projectId: id,
        webhookId,
        siteUrl,
      });
      return noStoreJson({ project, deleted: true });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to delete webhook";
      return noStoreJson({ error: message }, { status: statusFor(message) });
    }
  } catch (err) {
    return handleOperationError(err, "Failed to delete outbound webhook.");
  }
}

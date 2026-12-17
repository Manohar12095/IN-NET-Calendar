import { z } from "zod";
import { getSiteUrl } from "@/lib/integrations/catalog";
import { deleteProject, updateProject } from "@/lib/integrations/projects";
import {
  noStoreJson,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const patchSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    enabled: z.boolean().optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update",
  });

function errorStatus(message: string): number {
  return message.toLowerCase().includes("not found") ? 404 : 400;
}

export async function PATCH(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const auth = await requireHumanJsonMutation(request, "integrations:projects:update", 40);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx, body } = auth.value;
    const { id } = await context.params;
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return noStoreJson(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const siteUrl = getSiteUrl(new URL(request.url).origin);
    try {
      const project = await updateProject({
        db,
        userId: ctx.userId,
        projectId: id,
        siteUrl,
        patch: parsed.data,
      });
      return noStoreJson({ project });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to update project";
      return noStoreJson({ error: message }, { status: errorStatus(message) });
    }
  } catch (err) {
    return handleOperationError(err, "Failed to update project.");
  }
}

export async function DELETE(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;

  const auth = await requireHumanSession("integrations:projects:delete", 30);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx } = auth.value;
    const { id } = await context.params;
    try {
      await deleteProject({ db, userId: ctx.userId, projectId: id });
      return noStoreJson({ deleted: true, id });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to delete project";
      return noStoreJson({ error: message }, { status: errorStatus(message) });
    }
  } catch (err) {
    return handleOperationError(err, "Failed to delete project.");
  }
}

import { getSiteUrl } from "@/lib/integrations/catalog";
import {
  rotateProjectApiKey,
  toSanitizedProject,
} from "@/lib/integrations/projects";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
} from "@/lib/security/route-helper";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** Rotate the scoped API key that belongs to a connected project. */
export async function POST(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const auth = await requireHumanJsonMutation(request, "integrations:projects:rotate", 20);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx } = auth.value;
    const { id } = await context.params;
    const siteUrl = getSiteUrl(new URL(request.url).origin);
    try {
      const { api_key, project } = await rotateProjectApiKey({
        db,
        userId: ctx.userId,
        projectId: id,
      });
      return noStoreJson({
        api_key,
        project: toSanitizedProject(project, ctx.userId, siteUrl),
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to rotate API key";
      return noStoreJson(
        { error: message },
        { status: message.toLowerCase().includes("not found") ? 404 : 400 }
      );
    }
  } catch (err) {
    return handleOperationError(err, "Failed to rotate project API key.");
  }
}

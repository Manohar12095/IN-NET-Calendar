import { z } from "zod";
import { getSiteUrl } from "@/lib/integrations/catalog";
import { addProjectWebhook } from "@/lib/integrations/projects";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
} from "@/lib/security/route-helper";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const addSchema = z
  .object({
    url: z.string().trim().min(10).max(1024),
    events: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    description: z.string().trim().max(200).nullish(),
    secret: z.string().trim().min(16).max(128).optional(),
  })
  .strict();

export async function POST(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const auth = await requireHumanJsonMutation(request, "integrations:webhooks:create", 30);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx, body } = auth.value;
    const { id } = await context.params;
    const parsed = addSchema.safeParse(body);
    if (!parsed.success) {
      return noStoreJson(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const siteUrl = getSiteUrl(new URL(request.url).origin);
    try {
      const result = await addProjectWebhook({
        db,
        userId: ctx.userId,
        projectId: id,
        input: {
          url: parsed.data.url,
          events: parsed.data.events,
          description: parsed.data.description ?? null,
          secret: parsed.data.secret,
        },
        siteUrl,
      });
      return noStoreJson(
        {
          project: result.project,
          signing_secret: result.signing_secret,
          webhook_id: result.project.webhooks[result.project.webhooks.length - 1]?.id,
        },
        { status: 201 }
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to add webhook";
      return noStoreJson(
        { error: message },
        { status: message.toLowerCase().includes("not found") ? 404 : 400 }
      );
    }
  } catch (err) {
    return handleOperationError(err, "Failed to add outbound webhook.");
  }
}

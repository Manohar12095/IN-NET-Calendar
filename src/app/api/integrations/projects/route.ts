import { z } from "zod";
import { getSiteUrl } from "@/lib/integrations/catalog";
import { createProject } from "@/lib/integrations/projects";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
} from "@/lib/security/route-helper";

export const dynamic = "force-dynamic";

const webhookInputSchema = z.object({
  url: z.string().trim().min(10).max(1024),
  events: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  description: z.string().trim().max(200).nullish(),
  secret: z.string().trim().min(16).max(128).optional(),
});

const createProjectSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(500).nullish(),
    webhooks: z.array(webhookInputSchema).max(10).optional(),
  })
  .strict();

export async function POST(request: Request): Promise<Response> {
  const auth = await requireHumanJsonMutation(
    request,
    "integrations:projects:create",
    20,
    32 * 1024
  );
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx, body } = auth.value;
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return noStoreJson(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const siteUrl = getSiteUrl(new URL(request.url).origin);

    try {
      const result = await createProject({
        db,
        userId: ctx.userId,
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        webhooks: (parsed.data.webhooks ?? []).map((w) => ({
          url: w.url,
          events: w.events,
          description: w.description ?? null,
          secret: w.secret,
        })),
        siteUrl,
      });
      return noStoreJson(
        {
          project: result.project,
          api_key: result.api_key,
          webhooks: result.webhooks,
        },
        { status: 201 }
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to create project";
      return noStoreJson({ error: message }, { status: 400 });
    }
  } catch (err) {
    return handleOperationError(err, "Failed to create project.");
  }
}

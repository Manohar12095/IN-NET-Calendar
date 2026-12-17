import { unlinkConnection } from "@/lib/integrations/linking";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
} from "@/lib/security/route-helper";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const auth = await requireHumanJsonMutation(request, "integrations:unlink", 20);
  if (!auth.ok) return auth.response;

  try {
    const { db, ctx } = auth.value;
    const { id } = await context.params;
    await unlinkConnection({ db, userId: ctx.userId, connectionId: id });
    return noStoreJson({ ok: true, unlinked: true });
  } catch (err) {
    return handleOperationError(err, "Failed to unlink chat.");
  }
}

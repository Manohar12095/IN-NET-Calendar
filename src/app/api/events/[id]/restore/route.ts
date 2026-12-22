import { z } from "zod";
import { restoreEvent } from "@/lib/planning-operations";
import { noStoreJson, verifySameOriginRequest } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanSession,
} from "@/lib/security/route-helper";

const idSchema = z.string().uuid();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const originCheck = verifySameOriginRequest(request);
  if (!originCheck.ok) return originCheck.response;

  const session = await requireHumanSession("events:restore", 60);
  if (!session.ok) return session.response;

  try {
    const { id } = await context.params;
    const eventId = idSchema.parse(id);
    const result = await restoreEvent(session.value.db, session.value.ctx, eventId);
    return noStoreJson(result);
  } catch (err) {
    return handleOperationError(err, "Unable to restore event.");
  }
}

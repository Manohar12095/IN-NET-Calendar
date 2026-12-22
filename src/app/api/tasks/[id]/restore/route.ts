import { z } from "zod";
import { restoreTask } from "@/lib/planning-operations";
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

  const session = await requireHumanSession("tasks:restore", 60);
  if (!session.ok) return session.response;

  try {
    const { id } = await context.params;
    const taskId = idSchema.parse(id);
    const result = await restoreTask(session.value.db, session.value.ctx, taskId);
    return noStoreJson(result);
  } catch (err) {
    return handleOperationError(err, "Unable to restore task.");
  }
}

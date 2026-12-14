import {
  deleteTask,
  updateTask,
} from "@/lib/planning-operations";
import { noStoreJson, verifySameOriginMutation } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const mut = await requireHumanJsonMutation(request, "tasks:update", 90);
  if (!mut.ok) return mut.response;

  try {
    const { id } = await context.params;
    const result = await updateTask(
      mut.value.db,
      mut.value.ctx,
      id,
      mut.value.body
    );
    return noStoreJson(result);
  } catch (err) {
    return handleOperationError(err, "Unable to update task.");
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const originCheck = verifySameOriginMutation({
    ...request,
    headers: new Headers([
      ...request.headers.entries(),
      ["content-type", "application/json"],
    ]),
  } as Request);
  if (!originCheck.ok) return originCheck.response;

  const session = await requireHumanSession("tasks:delete", 60);
  if (!session.ok) return session.response;

  try {
    const { id } = await context.params;
    const result = await deleteTask(session.value.db, session.value.ctx, id);
    return noStoreJson(result);
  } catch (err) {
    return handleOperationError(err, "Unable to delete task.");
  }
}

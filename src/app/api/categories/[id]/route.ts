import { deleteCategory, updateCategory } from "@/lib/planning-operations";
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
  const mut = await requireHumanJsonMutation(request, "categories:update", 60);
  if (!mut.ok) return mut.response;

  try {
    const { id } = await context.params;
    const category = await updateCategory(
      mut.value.db,
      mut.value.ctx,
      id,
      mut.value.body
    );
    return noStoreJson({ category });
  } catch (err) {
    return handleOperationError(err, "Unable to update category.");
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const originCheck = verifySameOriginMutation(
    new Request(request.url, {
      method: "DELETE",
      headers: new Headers([
        ...request.headers.entries(),
        ["content-type", "application/json"],
      ]),
    })
  );
  if (!originCheck.ok) return originCheck.response;

  const session = await requireHumanSession("categories:delete", 60);
  if (!session.ok) return session.response;

  try {
    const { id } = await context.params;
    await deleteCategory(session.value.db, session.value.ctx, id);
    return noStoreJson({ deleted: true });
  } catch (err) {
    return handleOperationError(err, "Unable to delete category.");
  }
}

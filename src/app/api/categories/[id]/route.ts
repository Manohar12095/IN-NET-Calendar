import { z } from "zod";
import { deleteCategory, updateCategory } from "@/lib/planning-operations";
import { noStoreJson, verifySameOriginRequest } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";

const idSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const mut = await requireHumanJsonMutation(request, "categories:update", 60);
  if (!mut.ok) return mut.response;

  try {
    const { id } = await context.params;
    const categoryId = idSchema.parse(id);
    const category = await updateCategory(
      mut.value.db,
      mut.value.ctx,
      categoryId,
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
  const originCheck = verifySameOriginRequest(request);
  if (!originCheck.ok) return originCheck.response;

  const session = await requireHumanSession("categories:delete", 60);
  if (!session.ok) return session.response;

  try {
    const { id } = await context.params;
    const categoryId = idSchema.parse(id);
    await deleteCategory(session.value.db, session.value.ctx, categoryId);
    return noStoreJson({ deleted: true });
  } catch (err) {
    return handleOperationError(err, "Unable to delete category.");
  }
}

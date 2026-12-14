import {
  createCategory,
  getCategories,
} from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";

export async function GET(): Promise<Response> {
  const session = await requireHumanSession("categories:read", 180);
  if (!session.ok) return session.response;

  try {
    const categories = await getCategories(session.value.db, session.value.ctx);
    return noStoreJson({ categories });
  } catch (err) {
    return handleOperationError(err, "Unable to fetch categories.");
  }
}

export async function POST(request: Request): Promise<Response> {
  const mut = await requireHumanJsonMutation(request, "categories:create", 60);
  if (!mut.ok) return mut.response;

  try {
    const category = await createCategory(
      mut.value.db,
      mut.value.ctx,
      mut.value.body
    );
    return noStoreJson({ category }, { status: 201 });
  } catch (err) {
    return handleOperationError(err, "Unable to create category.");
  }
}

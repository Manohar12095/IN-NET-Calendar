import {
  createTask,
  getTasks,
} from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";

export async function GET(request: Request): Promise<Response> {
  const session = await requireHumanSession("tasks:read", 180);
  if (!session.ok) return session.response;

  try {
    const { searchParams } = new URL(request.url);
    const tasks = await getTasks(session.value.db, session.value.ctx, {
      ...(searchParams.get("status")
        ? { status: searchParams.get("status") }
        : {}),
      ...(searchParams.get("urgency")
        ? { urgency: searchParams.get("urgency") }
        : {}),
      ...(searchParams.get("category_id")
        ? { category_id: searchParams.get("category_id") }
        : {}),
      ...(searchParams.get("smart_list")
        ? { smart_list: searchParams.get("smart_list") }
        : {}),
      ...(searchParams.get("search")
        ? { search: searchParams.get("search") }
        : {}),
      only_deleted: searchParams.get("only_deleted") === "true",
      include_deleted: searchParams.get("include_deleted") === "true",
    });
    return noStoreJson({ tasks });
  } catch (err) {
    return handleOperationError(err, "Unable to fetch tasks.");
  }
}

export async function POST(request: Request): Promise<Response> {
  const mut = await requireHumanJsonMutation(request, "tasks:create", 60);
  if (!mut.ok) return mut.response;

  try {
    const result = await createTask(
      mut.value.db,
      mut.value.ctx,
      mut.value.body
    );
    return noStoreJson(result, { status: 201 });
  } catch (err) {
    return handleOperationError(err, "Unable to create task.");
  }
}

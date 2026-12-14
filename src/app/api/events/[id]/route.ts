import { deleteEvent, updateEvent } from "@/lib/planning-operations";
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
  const mut = await requireHumanJsonMutation(request, "events:update", 90);
  if (!mut.ok) return mut.response;

  try {
    const { id } = await context.params;
    const result = await updateEvent(
      mut.value.db,
      mut.value.ctx,
      id,
      mut.value.body
    );
    return noStoreJson(result);
  } catch (err) {
    return handleOperationError(err, "Unable to update event.");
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

  const session = await requireHumanSession("events:delete", 60);
  if (!session.ok) return session.response;

  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const scope =
      searchParams.get("scope") === "occurrence" ? "occurrence" : "series";
    const occurrenceStartAt = searchParams.get("occurrence_start_at") ?? undefined;
    const result = await deleteEvent(session.value.db, session.value.ctx, id, {
      scope,
      occurrenceStartAt,
    });
    return noStoreJson(result);
  } catch (err) {
    return handleOperationError(err, "Unable to delete event.");
  }
}

import { restoreEvent } from "@/lib/planning-operations";
import { noStoreJson, verifySameOriginMutation } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanSession,
} from "@/lib/security/route-helper";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const originCheck = verifySameOriginMutation(
    new Request(request.url, {
      method: "POST",
      headers: new Headers([
        ...request.headers.entries(),
        ["content-type", "application/json"],
      ]),
    })
  );
  if (!originCheck.ok) return originCheck.response;

  const session = await requireHumanSession("events:restore", 60);
  if (!session.ok) return session.response;

  try {
    const { id } = await context.params;
    const result = await restoreEvent(session.value.db, session.value.ctx, id);
    return noStoreJson(result);
  } catch (err) {
    return handleOperationError(err, "Unable to restore event.");
  }
}

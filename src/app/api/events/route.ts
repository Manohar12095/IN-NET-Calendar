import { createEvent, getEvents } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";

export async function GET(request: Request): Promise<Response> {
  const session = await requireHumanSession("events:read", 180);
  if (!session.ok) return session.response;

  try {
    const { searchParams } = new URL(request.url);
    const now = new Date();
    const rangeStart =
      searchParams.get("range_start") ??
      new Date(now.getTime() - 30 * 86_400_000).toISOString();
    const rangeEnd =
      searchParams.get("range_end") ??
      new Date(now.getTime() + 60 * 86_400_000).toISOString();

    const events = await getEvents(session.value.db, session.value.ctx, {
      range_start: rangeStart,
      range_end: rangeEnd,
      ...(searchParams.get("category_id")
        ? { category_id: searchParams.get("category_id") }
        : {}),
    });
    return noStoreJson({ events });
  } catch (err) {
    return handleOperationError(err, "Unable to fetch events.");
  }
}

export async function POST(request: Request): Promise<Response> {
  const mut = await requireHumanJsonMutation(request, "events:create", 60);
  if (!mut.ok) return mut.response;

  try {
    const result = await createEvent(
      mut.value.db,
      mut.value.ctx,
      mut.value.body
    );
    return noStoreJson(result, { status: 201 });
  } catch (err) {
    return handleOperationError(err, "Unable to create event.");
  }
}

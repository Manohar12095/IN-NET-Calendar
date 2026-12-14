import { search } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanSession,
} from "@/lib/security/route-helper";

export async function GET(request: Request): Promise<Response> {
  const session = await requireHumanSession("search:read", 180);
  if (!session.ok) return session.response;

  try {
    const { searchParams } = new URL(request.url);
    const results = await search(session.value.db, session.value.ctx, {
      q: searchParams.get("q") ?? "",
      type: searchParams.get("type") ?? "all",
      ...(searchParams.get("status")
        ? { status: searchParams.get("status") }
        : {}),
      ...(searchParams.get("urgency")
        ? { urgency: searchParams.get("urgency") }
        : {}),
      ...(searchParams.get("category_id")
        ? { category_id: searchParams.get("category_id") }
        : {}),
      ...(searchParams.get("date_from")
        ? { date_from: searchParams.get("date_from") }
        : {}),
      ...(searchParams.get("date_to")
        ? { date_to: searchParams.get("date_to") }
        : {}),
    });
    return noStoreJson(results);
  } catch (err) {
    return handleOperationError(err, "Search failed.");
  }
}

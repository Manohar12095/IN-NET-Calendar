import { findFreeSlots, getCalendar, getDailySummary } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanSession,
} from "@/lib/security/route-helper";

export async function GET(request: Request): Promise<Response> {
  const session = await requireHumanSession("calendar:read", 180);
  if (!session.ok) return session.response;

  try {
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("mode");

    if (mode === "summary") {
      const summary = await getDailySummary(session.value.db, session.value.ctx);
      return noStoreJson(summary);
    }

    const now = new Date();
    const rangeStart =
      searchParams.get("range_start") ??
      new Date(now.getTime() - 7 * 86_400_000).toISOString();
    const rangeEnd =
      searchParams.get("range_end") ??
      new Date(now.getTime() + 35 * 86_400_000).toISOString();

    if (mode === "free_slots") {
      const duration = Number(searchParams.get("duration_minutes") ?? 30);
      const slots = await findFreeSlots(session.value.db, session.value.ctx, {
        range_start: rangeStart,
        range_end: rangeEnd,
        duration_minutes: Number.isFinite(duration) ? duration : 30,
      });
      return noStoreJson({ slots });
    }

    const data = await getCalendar(session.value.db, session.value.ctx, {
      range_start: rangeStart,
      range_end: rangeEnd,
      ...(searchParams.get("category_id")
        ? { category_id: searchParams.get("category_id") }
        : {}),
    });
    return noStoreJson(data);
  } catch (err) {
    return handleOperationError(err, "Unable to load calendar.");
  }
}

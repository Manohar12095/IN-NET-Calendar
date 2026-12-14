import { createReminder, getReminders } from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";
import type { ReminderRow } from "@/types/database";

export async function GET(request: Request): Promise<Response> {
  const session = await requireHumanSession("reminders:read", 180);
  if (!session.ok) return session.response;

  try {
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status") as ReminderRow["status"] | null;
    const reminders = await getReminders(session.value.db, session.value.ctx, {
      ...(searchParams.get("task_id")
        ? { task_id: searchParams.get("task_id")! }
        : {}),
      ...(searchParams.get("event_id")
        ? { event_id: searchParams.get("event_id")! }
        : {}),
      ...(statusParam ? { status: statusParam } : {}),
    });
    return noStoreJson({ reminders });
  } catch (err) {
    return handleOperationError(err, "Unable to fetch reminders.");
  }
}

export async function POST(request: Request): Promise<Response> {
  const mut = await requireHumanJsonMutation(request, "reminders:create", 60);
  if (!mut.ok) return mut.response;

  try {
    const result = await createReminder(
      mut.value.db,
      mut.value.ctx,
      mut.value.body
    );
    return noStoreJson(result, { status: 201 });
  } catch (err) {
    return handleOperationError(err, "Unable to create reminder.");
  }
}

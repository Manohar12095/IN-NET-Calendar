import {
  getDeletedEvents,
  getReminders,
  getTasks,
} from "@/lib/planning-operations";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanSession,
} from "@/lib/security/route-helper";

export async function GET(): Promise<Response> {
  const session = await requireHumanSession("trash:read", 120);
  if (!session.ok) return session.response;

  try {
    const [tasks, events, reminders] = await Promise.all([
      getTasks(session.value.db, session.value.ctx, {
        only_deleted: true,
        limit: 100,
      }),
      getDeletedEvents(session.value.db, session.value.ctx),
      getReminders(session.value.db, session.value.ctx, { only_deleted: true }),
    ]);

    return noStoreJson({ tasks, events, reminders });
  } catch (err) {
    return handleOperationError(err, "Unable to load trash.");
  }
}

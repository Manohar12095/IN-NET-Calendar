import { z } from "zod";
import { deleteReminder, updateReminder } from "@/lib/planning-operations";
import { snoozeReminderSchema } from "@/lib/schemas/reminder";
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
  const mut = await requireHumanJsonMutation(request, "reminders:update", 90);
  if (!mut.ok) return mut.response;

  try {
    const { id } = await context.params;
    const reminderId = idSchema.parse(id);
    const raw = mut.value.body as Record<string, unknown>;

    if (raw && typeof raw === "object" && "snooze_minutes" in raw) {
      const snooze = snoozeReminderSchema.parse(raw);
      const nextTime = new Date(
        Date.now() + snooze.snooze_minutes * 60_000
      ).toISOString();
      const result = await updateReminder(mut.value.db, mut.value.ctx, reminderId, {
        remind_at: nextTime,
        snoozed_until: nextTime,
        status: "snoozed",
      });
      return noStoreJson(result);
    }

    const result = await updateReminder(
      mut.value.db,
      mut.value.ctx,
      reminderId,
      mut.value.body
    );
    return noStoreJson(result);
  } catch (err) {
    return handleOperationError(err, "Unable to update reminder.");
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  const originCheck = verifySameOriginRequest(request);
  if (!originCheck.ok) return originCheck.response;

  const session = await requireHumanSession("reminders:delete", 60);
  if (!session.ok) return session.response;

  try {
    const { id } = await context.params;
    const reminderId = idSchema.parse(id);
    const result = await deleteReminder(session.value.db, session.value.ctx, reminderId);
    return noStoreJson(result);
  } catch (err) {
    return handleOperationError(err, "Unable to delete reminder.");
  }
}

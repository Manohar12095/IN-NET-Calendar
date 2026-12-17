import { z } from "zod";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";

const markReadSchema = z
  .object({
    id: z.string().uuid().optional(),
    mark_all: z.boolean().optional(),
  })
  .strict();

export async function GET(): Promise<Response> {
  const session = await requireHumanSession("notifications:read", 180);
  if (!session.ok) return session.response;

  const { data, error } = await session.value.db
    .from("notifications")
    .select("*")
    .eq("user_id", session.value.ctx.userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return noStoreJson(
      { error: "Unable to load notifications." },
      { status: 500 }
    );
  }

  const list = data ?? [];
  const unreadCount = list.filter((n) => !n.read_at).length;
  return noStoreJson({ notifications: list, unreadCount });
}

export async function PATCH(request: Request): Promise<Response> {
  const mut = await requireHumanJsonMutation(
    request,
    "notifications:update",
    90
  );
  if (!mut.ok) return mut.response;

  try {
    const input = markReadSchema.parse(mut.value.body);
    const nowIso = new Date().toISOString();

    if (input.mark_all) {
      const { error } = await mut.value.db
        .from("notifications")
        .update({ read_at: nowIso })
        .eq("user_id", mut.value.ctx.userId)
        .is("read_at", null);
      if (error) {
        return noStoreJson(
          { error: "Unable to update notifications." },
          { status: 500 }
        );
      }
    } else if (input.id) {
      const { error } = await mut.value.db
        .from("notifications")
        .update({ read_at: nowIso })
        .eq("id", input.id)
        .eq("user_id", mut.value.ctx.userId);
      if (error) {
        return noStoreJson(
          { error: "Unable to update notifications." },
          { status: 500 }
        );
      }
    }

    return noStoreJson({ updated: true });
  } catch (err) {
    return handleOperationError(err, "Unable to update notifications.");
  }
}

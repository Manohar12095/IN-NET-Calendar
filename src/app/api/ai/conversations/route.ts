import { z } from "zod";
import { noStoreJson } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";

const createConvSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
});

export async function GET(): Promise<Response> {
  try {
    const auth = await requireHumanSession("ai:conversations:read", 120);
    if (!auth.ok) return auth.response;

    const { db, ctx } = auth.value;
    const { data, error } = await db
      .from("ai_conversations")
      .select("id, title, created_at")
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false })
      .limit(40);

    if (error) {
      return noStoreJson({ error: error.message }, { status: 500 });
    }

    return noStoreJson({ conversations: data ?? [] });
  } catch (err) {
    return handleOperationError(err, "Failed to fetch conversations");
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireHumanJsonMutation(
      request,
      "ai:conversations:write",
      60
    );
    if (!auth.ok) return auth.response;

    const { db, ctx, body } = auth.value;
    const { title } = createConvSchema.parse(body ?? {});
    const { data, error } = await db
      .from("ai_conversations")
      .insert({
        user_id: ctx.userId,
        title: title ?? "New planning thread",
      })
      .select("id, title, created_at")
      .single();

    if (error || !data) {
      return noStoreJson(
        { error: error?.message ?? "Failed to create conversation" },
        { status: 500 }
      );
    }

    return noStoreJson({ conversation: data }, { status: 201 });
  } catch (err) {
    return handleOperationError(err, "Failed to create conversation");
  }
}

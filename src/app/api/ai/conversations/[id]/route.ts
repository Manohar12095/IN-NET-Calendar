import { z } from "zod";
import { noStoreJson, verifySameOriginMutation } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";

const idSchema = z.string().uuid();
const patchSchema = z.object({
  title: z.string().trim().min(1).max(160),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const auth = await requireHumanSession("ai:conversation:read", 120);
    if (!auth.ok) return auth.response;

    const { db, ctx } = auth.value;
    const { id } = await context.params;
    const convId = idSchema.parse(id);

    const { data: conversation } = await db
      .from("ai_conversations")
      .select("id, title, created_at")
      .eq("id", convId)
      .eq("user_id", ctx.userId)
      .maybeSingle();

    if (!conversation) {
      return noStoreJson({ error: "Conversation not found" }, { status: 404 });
    }

    const { data: messages, error } = await db
      .from("ai_messages")
      .select("id, role, content, tool_calls, metadata, created_at")
      .eq("conversation_id", convId)
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: true });

    if (error) {
      return noStoreJson({ error: error.message }, { status: 500 });
    }

    return noStoreJson({
      conversation,
      messages: messages ?? [],
    });
  } catch (err) {
    return handleOperationError(err, "Failed to load conversation");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const auth = await requireHumanJsonMutation(
      request,
      "ai:conversation:update",
      60
    );
    if (!auth.ok) return auth.response;

    const { db, ctx, body } = auth.value;
    const { id } = await context.params;
    const convId = idSchema.parse(id);
    const { title } = patchSchema.parse(body);

    const { data, error } = await db
      .from("ai_conversations")
      .update({ title })
      .eq("id", convId)
      .eq("user_id", ctx.userId)
      .select("id, title, created_at")
      .single();

    if (error || !data) {
      return noStoreJson({ error: "Conversation not found" }, { status: 404 });
    }

    return noStoreJson({ conversation: data });
  } catch (err) {
    return handleOperationError(err, "Failed to update conversation");
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<Response> {
  try {
    const originCheck = verifySameOriginMutation(request);
    if (!originCheck.ok) return originCheck.response;

    const auth = await requireHumanSession("ai:conversation:delete", 60);
    if (!auth.ok) return auth.response;

    const { db, ctx } = auth.value;
    const { id } = await context.params;
    const convId = idSchema.parse(id);

    const { error } = await db
      .from("ai_conversations")
      .delete()
      .eq("id", convId)
      .eq("user_id", ctx.userId);

    if (error) {
      return noStoreJson({ error: error.message }, { status: 500 });
    }

    return noStoreJson({ deleted: true });
  } catch (err) {
    return handleOperationError(err, "Failed to delete conversation");
  }
}

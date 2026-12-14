import { createSavedFilterSchema } from "@/lib/schemas/search";
import { noStoreJson, verifySameOriginMutation } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";
import type { Json } from "@/types/database";

export async function GET(): Promise<Response> {
  const session = await requireHumanSession("saved-filters:read", 120);
  if (!session.ok) return session.response;

  const { data, error } = await session.value.db
    .from("saved_filters")
    .select("*")
    .eq("user_id", session.value.ctx.userId)
    .order("created_at", { ascending: false });

  if (error) {
    return noStoreJson(
      { error: "Unable to load saved filters." },
      { status: 500 }
    );
  }
  return noStoreJson({ filters: data ?? [] });
}

export async function POST(request: Request): Promise<Response> {
  const mut = await requireHumanJsonMutation(
    request,
    "saved-filters:create",
    60
  );
  if (!mut.ok) return mut.response;

  try {
    const input = createSavedFilterSchema.parse(mut.value.body);
    const { data, error } = await mut.value.db
      .from("saved_filters")
      .insert({
        user_id: mut.value.ctx.userId,
        name: input.name,
        query_json: input.query_json as unknown as Json,
        is_pinned: input.is_pinned,
      })
      .select("*")
      .single();

    if (error || !data) {
      return noStoreJson(
        { error: "Unable to save filter." },
        { status: 500 }
      );
    }
    return noStoreJson({ filter: data }, { status: 201 });
  } catch (err) {
    return handleOperationError(err, "Unable to create saved filter.");
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const originCheck = verifySameOriginMutation(
    new Request(request.url, {
      method: "DELETE",
      headers: new Headers([
        ...request.headers.entries(),
        ["content-type", "application/json"],
      ]),
    })
  );
  if (!originCheck.ok) return originCheck.response;

  const session = await requireHumanSession("saved-filters:delete", 60);
  if (!session.ok) return session.response;

  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return noStoreJson({ error: "Missing filter id" }, { status: 400 });
  }

  const { error } = await session.value.db
    .from("saved_filters")
    .delete()
    .eq("id", id)
    .eq("user_id", session.value.ctx.userId);

  if (error) {
    return noStoreJson({ error: "Unable to delete filter." }, { status: 500 });
  }
  return noStoreJson({ deleted: true });
}

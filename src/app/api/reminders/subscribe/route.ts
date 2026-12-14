import { pushSubscriptionSchema } from "@/lib/schemas/reminder";
import { noStoreJson, verifySameOriginMutation } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";

export async function GET(): Promise<Response> {
  return noStoreJson({
    vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null,
    pushConfigured: Boolean(
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
    ),
  });
}

export async function POST(request: Request): Promise<Response> {
  const mut = await requireHumanJsonMutation(request, "push:subscribe", 30);
  if (!mut.ok) return mut.response;

  try {
    const sub = pushSubscriptionSchema.parse(mut.value.body);
    const userAgent = request.headers.get("user-agent") ?? null;

    const { data, error } = await mut.value.db
      .from("push_subscriptions")
      .upsert(
        {
          user_id: mut.value.ctx.userId,
          endpoint: sub.endpoint,
          p256dh: sub.keys.p256dh,
          auth: sub.keys.auth,
          user_agent: userAgent,
        },
        { onConflict: "user_id,endpoint" }
      )
      .select("*")
      .single();

    if (error) {
      console.error("Failed to save push subscription:", error);
      return noStoreJson(
        { error: "Unable to register push subscription." },
        { status: 500 }
      );
    }

    return noStoreJson({ subscription: data }, { status: 201 });
  } catch (err) {
    return handleOperationError(err, "Invalid push subscription.");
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

  const session = await requireHumanSession("push:unsubscribe", 30);
  if (!session.ok) return session.response;

  const endpoint = new URL(request.url).searchParams.get("endpoint");
  if (!endpoint) {
    return noStoreJson({ error: "Missing endpoint parameter" }, { status: 400 });
  }

  await session.value.db
    .from("push_subscriptions")
    .delete()
    .eq("user_id", session.value.ctx.userId)
    .eq("endpoint", endpoint);

  return noStoreJson({ removed: true });
}

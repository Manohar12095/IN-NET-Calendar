import { z } from "zod";
import { noStoreJson, verifySameOriginMutation } from "@/lib/security/request-guard";
import {
  handleOperationError,
  requireHumanJsonMutation,
  requireHumanSession,
} from "@/lib/security/route-helper";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const accountPostSchema = z.object({
  action: z.literal("sign_out_all"),
});

const accountDeleteSchema = z.object({
  confirmEmail: z.string().email(),
});

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireHumanJsonMutation(
      request,
      "account:sessions",
      10
    );
    if (!auth.ok) return auth.response;

    const { db, body } = auth.value;
    accountPostSchema.parse(body);
    await db.auth.signOut({ scope: "global" });
    return noStoreJson({ signedOutAll: true });
  } catch (err) {
    return handleOperationError(err, "Failed to sign out active sessions");
  }
}

export async function DELETE(request: Request): Promise<Response> {
  try {
    const originCheck = verifySameOriginMutation(request);
    if (!originCheck.ok) return originCheck.response;

    const auth = await requireHumanSession("account:delete", 5);
    if (!auth.ok) return auth.response;

    const { db, ctx } = auth.value;
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user?.email) {
      return noStoreJson({ error: "User session missing email" }, { status: 400 });
    }

    const rawBody = (await request.json().catch(() => null)) as unknown;
    const { confirmEmail } = accountDeleteSchema.parse(rawBody);

    if (confirmEmail.toLowerCase() !== user.email.toLowerCase()) {
      return noStoreJson(
        { error: "Confirmation email does not match your account email." },
        { status: 400 }
      );
    }

    const adminDb = createSupabaseAdminClient();
    const { error } = await adminDb.auth.admin.deleteUser(ctx.userId);
    if (error) {
      return noStoreJson({ error: error.message }, { status: 500 });
    }

    await db.auth.signOut();
    return noStoreJson({ deleted: true });
  } catch (err) {
    return handleOperationError(err, "Failed to delete account");
  }
}

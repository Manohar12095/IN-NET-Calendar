import { aiConfirmActionSchema, executeConfirmedAiAction } from "@/lib/ai/tools";
import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError, requireHumanJsonMutation } from "@/lib/security/route-helper";

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireHumanJsonMutation(request, "ai:confirm", 60);
    if (!auth.ok) return auth.response;

    const { db, ctx, body } = auth.value;
    const payload = aiConfirmActionSchema.parse(body);
    const result = await executeConfirmedAiAction(db, ctx, payload);
    return noStoreJson(result, { status: 200 });
  } catch (err) {
    return handleOperationError(err, "Failed to confirm AI action");
  }
}

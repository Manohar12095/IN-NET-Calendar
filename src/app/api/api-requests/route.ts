import { noStoreJson } from "@/lib/security/request-guard";
import { handleOperationError, requireHumanSession } from "@/lib/security/route-helper";

export async function GET(): Promise<Response> {
  try {
    const auth = await requireHumanSession("api-requests:read", 120);
    if (!auth.ok) return auth.response;

    const { db, ctx } = auth.value;
    const { data, error } = await db
      .from("api_requests")
      .select("id, api_key_id, method, path, status_code, ip, created_at")
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false })
      .limit(60);

    if (error) {
      return noStoreJson({ error: error.message }, { status: 500 });
    }

    return noStoreJson({ requests: data ?? [] });
  } catch (err) {
    return handleOperationError(err, "Failed to fetch API request log");
  }
}

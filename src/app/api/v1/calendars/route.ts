import { authenticateApiRequest, recordApiRequest } from "@/lib/api-auth";
import { noStoreJson } from "@/lib/security/request-guard";

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateApiRequest(request, "read");
  if (!auth.ok) return auth.response;

  const [{ data: calendars }, { data: shared }] = await Promise.all([
    auth.value.adminDb
      .from("user_calendars")
      .select("*")
      .eq("user_id", auth.value.userId)
      .is("deleted_at", null)
      .order("name", { ascending: true }),
    auth.value.adminDb
      .from("calendar_shares")
      .select("*")
      .eq("shared_with_user_id", auth.value.userId)
      .is("revoked_at", null),
  ]);

  await recordApiRequest(auth.value.adminDb, {
    apiKeyId: auth.value.apiKeyId,
    userId: auth.value.userId,
    method: "GET",
    path: new URL(request.url).pathname,
    statusCode: 200,
    startedAt: auth.value.startedAt,
  });

  return noStoreJson({
    calendars: calendars ?? [],
    sharedWithUser: shared ?? [],
  });
}

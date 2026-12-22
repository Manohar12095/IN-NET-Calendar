import { z } from "zod";
import { syncExternalCalendarConnection } from "@/lib/calendar-sync/sync-runner";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
  verifySameOriginMutation,
  verifySameOriginRequest,
} from "@/lib/security/request-guard";
import { requireHumanSession } from "@/lib/security/route-helper";

export async function GET() {
  const gate = await requireHumanSession("cal-sync-read", 90);
  if (!gate.ok) return gate.response;

  const userId = gate.value.ctx.userId;
  const admin = createSupabaseAdminClient();

  const [connsRes, mapsRes, jobsRes, logsRes] = await Promise.all([
    admin
      .from("external_calendar_connections")
      // NEVER return secrets_enc to UI
      .select(
        "id, provider, account_email, display_name, scopes, status, last_sync_at, last_success_at, last_error, created_at"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    admin
      .from("external_calendar_mappings")
      .select("*")
      .eq("user_id", userId)
      .order("external_calendar_name", { ascending: true }),
    admin
      .from("calendar_sync_jobs")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(15),
    admin
      .from("calendar_sync_logs")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  return noStoreJson({
    googleConfigured: Boolean(
      process.env.GOOGLE_CLIENT_ID?.trim() &&
        process.env.GOOGLE_CLIENT_SECRET?.trim()
    ),
    outlookConfigured: Boolean(
      process.env.MICROSOFT_CLIENT_ID?.trim() &&
        process.env.MICROSOFT_CLIENT_SECRET?.trim()
    ),
    connections: connsRes.data ?? [],
    mappings: mapsRes.data ?? [],
    jobs: jobsRes.data ?? [],
    logs: logsRes.data ?? [],
  });
}

export async function POST(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;
  const gate = await requireHumanSession("cal-sync-run", 30);
  if (!gate.ok) return gate.response;
  const bodyRes = await parseJsonBodyWithLimit(request, 8192);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.object({ connectionId: z.string().uuid() });
  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) return noStoreJson({ error: "connectionId required" }, { status: 400 });

  const admin = createSupabaseAdminClient();
  const { data: conn } = await admin
    .from("external_calendar_connections")
    .select("id")
    .eq("id", parsed.data.connectionId)
    .eq("user_id", gate.value.ctx.userId)
    .maybeSingle();

  if (!conn) return noStoreJson({ error: "Connection not found" }, { status: 404 });

  try {
    const result = await syncExternalCalendarConnection(conn.id);
    return noStoreJson({ ok: true, ...result });
  } catch (err) {
    return noStoreJson(
      { error: err instanceof Error ? err.message : "Sync failed" },
      { status: 502 }
    );
  }
}

export async function PATCH(request: Request) {
  const originCheck = verifySameOriginMutation(request);
  if (!originCheck.ok) return originCheck.response;
  const gate = await requireHumanSession("cal-sync-map", 60);
  if (!gate.ok) return gate.response;
  const bodyRes = await parseJsonBodyWithLimit(request, 8192);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.object({
    mappingId: z.string().uuid(),
    sync_enabled: z.boolean().optional(),
    sync_direction: z.enum(["read_only", "two_way"]).optional(),
  });
  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) return noStoreJson({ error: "Invalid mapping update" }, { status: 400 });

  const { mappingId, ...fields } = parsed.data;
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("external_calendar_mappings")
    .update(fields)
    .eq("id", mappingId)
    .eq("user_id", gate.value.ctx.userId)
    .select("*")
    .single();
  if (error) return noStoreJson({ error: error.message }, { status: 400 });
  return noStoreJson({ mapping: data });
}

export async function DELETE(request: Request) {
  const originCheck = verifySameOriginRequest(request);
  if (!originCheck.ok) return originCheck.response;
  const gate = await requireHumanSession("cal-sync-disconnect", 30);
  if (!gate.ok) return gate.response;

  const id = new URL(request.url).searchParams.get("connectionId");
  if (!id || !z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Valid connectionId required" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  await admin
    .from("external_calendar_connections")
    .delete()
    .eq("id", id)
    .eq("user_id", gate.value.ctx.userId);

  return noStoreJson({ disconnected: true });
}

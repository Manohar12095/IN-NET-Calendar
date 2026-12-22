import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  recordAdminAuditLog,
  requireAdminApiAccess,
} from "@/lib/admin/auth";
import { runEncyclopediaImportPipeline } from "@/lib/global-calendar/importer";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "encyclopedia.import",
  });
  if (!gate.ok) return gate.response;

  const admin = createSupabaseAdminClient();
  const [batchesRes, itemsRes] = await Promise.all([
    admin
      .from("event_import_batches")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20),
    admin
      .from("event_import_items")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return noStoreJson({
    batches: batchesRes.data ?? [],
    recentItems: itemsRes.data ?? [],
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "encyclopedia.import",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 8192);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.object({
    action: z.enum(["preview", "commit", "approve", "reject"]).default("preview"),
    batchId: z.string().uuid().optional(),
  });

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid import request" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (parsed.data.action === "reject" && parsed.data.batchId) {
    await admin
      .from("event_import_batches")
      .update({ status: "rejected" })
      .eq("id", parsed.data.batchId);
    return noStoreJson({ ok: true, status: "rejected" });
  }

  const mode =
    parsed.data.action === "preview" ? "preview" : "commit";
  const result = await runEncyclopediaImportPipeline({
    mode,
    adminUserId: gate.admin.adminUserId,
  });

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: `encyclopedia.import.${mode}`,
    module: "global_calendar",
    after: result.summary,
  });

  return noStoreJson({
    message:
      mode === "preview"
        ? `Preview detected ${result.summary.totalDetected} canonical events across V1+V2+V3 (${result.summary.duplicatesSkipped} exact duplicates skipped).`
        : `Successfully imported ${result.summary.totalNew} canonical events across V1+V2+V3 with Koovagam -> Kallakurichi district correction applied!`,
    ...result,
  });
}

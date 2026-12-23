import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  recordAdminAuditLog,
  requireAdminApiAccess,
} from "@/lib/admin/auth";
import {
  runEncyclopediaImportCommit,
  runEncyclopediaImportPreview,
} from "@/lib/global-calendar/importer";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";

export const runtime = "nodejs";
export const maxDuration = 300;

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

  if (batchesRes.error || itemsRes.error) {
    return noStoreJson(
      { error: "Failed to load encyclopedia import history" },
      { status: 500 }
    );
  }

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
    action: z.enum(["preview", "commit", "approve", "reject"]),
    batchId: z.string().uuid().optional(),
  });

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid import request" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { action, batchId } = parsed.data;

  if (action === "preview") {
    try {
      const result = await runEncyclopediaImportPreview({
        adminUserId: gate.admin.adminUserId,
      });
      await recordAdminAuditLog({
        adminUserId: gate.admin.adminUserId,
        adminLoginId: gate.admin.loginId,
        action: "encyclopedia.import.preview",
        module: "global_calendar",
        after: result.summary,
      });
      return noStoreJson({
        message: `Preview ready: ${result.summary.totalDetected} canonical events detected (${result.summary.totalNew} new, ${result.summary.totalUpdated} existing updates, ${result.summary.totalManualReview} requiring manual review, ${result.summary.duplicatesSkipped} exact duplicates skipped). Approve this preview batch before committing.`,
        ...result,
      });
    } catch (error) {
      return noStoreJson(
        {
          error:
            error instanceof Error
              ? error.message
              : "Encyclopedia preview failed",
        },
        { status: 500 }
      );
    }
  }

  if (!batchId) {
    return noStoreJson(
      { error: `batchId is required for action "${action}"` },
      { status: 400 }
    );
  }

  const { data: batch, error: batchError } = await admin
    .from("event_import_batches")
    .select("id,status")
    .eq("id", batchId)
    .maybeSingle();
  if (batchError) {
    return noStoreJson({ error: "Failed to load import batch" }, { status: 500 });
  }
  if (!batch) {
    return noStoreJson({ error: "Import batch not found" }, { status: 404 });
  }

  if (action === "approve") {
    if (batch.status !== "preview") {
      return noStoreJson(
        { error: `Only preview batches can be approved (current status: ${batch.status})` },
        { status: 409 }
      );
    }
    const { data: approved, error: approveError } = await admin
      .from("event_import_batches")
      .update({ status: "approved" })
      .eq("id", batchId)
      .eq("status", "preview")
      .select("*")
      .maybeSingle();
    if (approveError) {
      return noStoreJson({ error: "Failed to approve import batch" }, { status: 500 });
    }
    if (!approved) {
      return noStoreJson(
        { error: "Import batch is no longer in preview state" },
        { status: 409 }
      );
    }
    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "encyclopedia.import.approve",
      module: "global_calendar",
      after: { batchId },
    });
    return noStoreJson({ ok: true, status: "approved", batch: approved });
  }

  if (action === "reject") {
    if (batch.status !== "preview" && batch.status !== "approved") {
      return noStoreJson(
        { error: `Only preview or approved batches can be rejected (current status: ${batch.status})` },
        { status: 409 }
      );
    }
    const { data: rejected, error: rejectError } = await admin
      .from("event_import_batches")
      .update({ status: "rejected", completed_at: new Date().toISOString() })
      .eq("id", batchId)
      .in("status", ["preview", "approved"])
      .select("id,status")
      .maybeSingle();
    if (rejectError) {
      return noStoreJson({ error: "Failed to reject import batch" }, { status: 500 });
    }
    if (!rejected) {
      return noStoreJson(
        { error: "Import batch is no longer in a rejectable state" },
        { status: 409 }
      );
    }
    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "encyclopedia.import.reject",
      module: "global_calendar",
      after: { batchId },
    });
    return noStoreJson({ ok: true, status: "rejected" });
  }

  // Commit
  if (batch.status !== "approved") {
    return noStoreJson(
      { error: `Import batch must be approved before commit (current status: ${batch.status})` },
      { status: 409 }
    );
  }

  try {
    const result = await runEncyclopediaImportCommit({
      adminUserId: gate.admin.adminUserId,
      batchId,
    });
    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "encyclopedia.import.commit",
      module: "global_calendar",
      after: result.summary,
    });
    return noStoreJson({
      message: `Imported ${result.summary.totalSucceeded} canonical events (${result.summary.totalNew} new, ${result.summary.totalUpdated} updated) and ${result.summary.instancesUpserted} annual instances. ${result.summary.totalManualReview} zero-instance records remain for manual review. Koovagam correction applied; legacy Villupuram rows retired: ${result.summary.legacyVillupuramKoovagamRetired}.`,
      ...result,
    });
  } catch (error) {
    return noStoreJson(
      {
        error:
          error instanceof Error
            ? error.message
            : "Encyclopedia import commit failed",
      },
      { status: 500 }
    );
  }
}

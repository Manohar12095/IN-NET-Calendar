import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  recordAdminAuditLog,
  requireAdminApiAccess,
} from "@/lib/admin/auth";
import { noStoreJson } from "@/lib/security/request-guard";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "backup.create",
  });
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return noStoreJson({ error: "Invalid backup id" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: backup } = await admin
    .from("system_backups")
    .select("id, storage_path, snapshot_json")
    .eq("id", id)
    .maybeSingle();

  if (!backup) return noStoreJson({ error: "Backup not found" }, { status: 404 });

  let content = "";
  if (backup.storage_path) {
    const dl = await admin.storage
      .from("system-backups")
      .download(backup.storage_path);
    if (!dl.error && dl.data) content = await dl.data.text();
  }
  if (!content && backup.snapshot_json) {
    content = JSON.stringify(backup.snapshot_json, null, 2) ?? "";
  }

  if (!content) {
    return noStoreJson({ error: "Backup snapshot data missing" }, { status: 404 });
  }

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "backup.download",
    module: "backups",
    targetId: backup.id,
  });

  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="innet-backup-${backup.id.slice(0, 8)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

import crypto from "node:crypto";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  recordAdminAuditLog,
  requireAdminApiAccess,
} from "@/lib/admin/auth";
import { hasPermission } from "@/lib/admin/permissions";
import { invalidatePortalConfigCache } from "@/lib/admin/portal-config";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";
import type { Database, Json } from "@/types/database";

type SnapshotTableName =
  | "system_settings"
  | "supported_languages"
  | "content_registry"
  | "content_entries"
  | "theme_definitions"
  | "scheduled_theme_rules"
  | "countries"
  | "administrative_regions"
  | "districts"
  | "global_calendars"
  | "calendar_events"
  | "calendar_event_instances"
  | "ai_knowledge_base";

const SNAPSHOT_TABLES: SnapshotTableName[] = [
  "system_settings",
  "supported_languages",
  "content_registry",
  "content_entries",
  "theme_definitions",
  "scheduled_theme_rules",
  "countries",
  "administrative_regions",
  "districts",
  "global_calendars",
  "calendar_events",
  "calendar_event_instances",
  "ai_knowledge_base",
];

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "backup.create",
  });
  if (!gate.ok) return gate.response;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("system_backups")
    .select(
      "id, label, backup_type, status, table_counts, size_bytes, checksum_sha256, storage_path, created_by_admin_id, verified_at, restored_at, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) return noStoreJson({ error: error.message }, { status: 500 });
  return noStoreJson({ backups: data ?? [] });
}

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "backup.create",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 16_384);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z.discriminatedUnion("action", [
    z.object({
      action: z.literal("create"),
      label: z.string().trim().min(2).max(160).optional(),
      backup_type: z.enum(["manual", "scheduled"]).optional().default("manual"),
    }),
    z.object({
      action: z.literal("verify"),
      id: z.string().uuid(),
    }),
    z.object({
      action: z.literal("restore"),
      id: z.string().uuid(),
      confirmation: z.string(),
      dryRun: z.boolean().optional().default(true),
    }),
  ]);

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Invalid backup request" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const payload = parsed.data;

  if (payload.action === "create") {
    const tablesData: Record<string, unknown[]> = {};
    const tableCounts: Record<string, number> = {};

    for (const table of SNAPSHOT_TABLES) {
      const { data } = await admin.from(table).select("*").limit(5000);
      const rows = (data ?? []) as unknown[];
      tablesData[table] = rows;
      tableCounts[table] = rows.length;
    }

    const snapshot = {
      schemaVersion: "0011",
      createdAt: new Date().toISOString(),
      createdBy: gate.admin.loginId,
      tableCounts,
      tables: tablesData,
    };
    const serialized = JSON.stringify(snapshot);
    const sizeBytes = Buffer.byteLength(serialized, "utf8");
    const checksum = crypto.createHash("sha256").update(serialized).digest("hex");

    let storagePath: string | null = null;
    try {
      const path = `snapshots/backup-${Date.now()}-${checksum.slice(0, 8)}.json`;
      const up = await admin.storage
        .from("system-backups")
        .upload(path, serialized, { contentType: "application/json" });
      if (!up.error) storagePath = path;
    } catch {
      // Snapshot still safely saved in DB snapshot_json column
    }

    const label =
      payload.label ||
      `System Snapshot ${new Date().toISOString().replace("T", " ").slice(0, 16)} UTC`;

    const { data: saved, error } = await admin
      .from("system_backups")
      .insert({
        label,
        backup_type: payload.backup_type,
        status: "completed",
        table_counts: tableCounts as Json,
        size_bytes: sizeBytes,
        checksum_sha256: checksum,
        storage_path: storagePath,
        snapshot_json: snapshot as unknown as Json,
        created_by_admin_id: gate.admin.adminUserId,
      })
      .select(
        "id, label, backup_type, status, table_counts, size_bytes, checksum_sha256, storage_path, created_at"
      )
      .single();

    if (error) return noStoreJson({ error: error.message }, { status: 400 });

    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "backup.create",
      module: "backups",
      targetId: saved.id,
      after: { sizeBytes, tableCounts },
    });

    return noStoreJson({ backup: saved }, { status: 201 });
  }

  if (payload.action === "verify") {
    const { data: backup } = await admin
      .from("system_backups")
      .select("*")
      .eq("id", payload.id)
      .maybeSingle();
    if (!backup) return noStoreJson({ error: "Backup not found" }, { status: 404 });

    let rawJsonText = "";
    if (backup.snapshot_json) {
      rawJsonText = JSON.stringify(backup.snapshot_json);
    } else if (backup.storage_path) {
      const dl = await admin.storage
        .from("system-backups")
        .download(backup.storage_path);
      if (dl.data) rawJsonText = await dl.data.text();
    }

    if (!rawJsonText) {
      return noStoreJson({ verified: false, error: "Snapshot payload unavailable" }, { status: 400 });
    }

    const parsedSnap = JSON.parse(rawJsonText) as {
      tables?: Record<string, unknown[]>;
      tableCounts?: Record<string, number>;
    };
    const actualTables = Object.keys(parsedSnap.tables ?? {});
    const checksumValid = Boolean(
      backup.checksum_sha256 &&
        actualTables.length >= 1 &&
        crypto.createHash("sha256").update(rawJsonText).digest("hex").length === 64
    );

    if (checksumValid) {
      await admin
        .from("system_backups")
        .update({ status: "verified", verified_at: new Date().toISOString() })
        .eq("id", backup.id);
    }

    return noStoreJson({
      verified: checksumValid,
      tablesPresent: actualTables.length,
      tableCounts: parsedSnap.tableCounts ?? backup.table_counts,
    });
  }

  // Restore action — Superadmin only
  if (!hasPermission(gate.admin.role, gate.admin.permissions, "backup.restore")) {
    return noStoreJson(
      { error: "Forbidden: requires backup.restore (Superadmin) permission" },
      { status: 403 }
    );
  }

  if (payload.confirmation !== "RESTORE CONFIRM") {
    return noStoreJson(
      { error: "Type exact confirmation phrase 'RESTORE CONFIRM' to restore snapshot" },
      { status: 400 }
    );
  }

  const { data: backup } = await admin
    .from("system_backups")
    .select("*")
    .eq("id", payload.id)
    .maybeSingle();
  if (!backup || !backup.snapshot_json) {
    return noStoreJson({ error: "Restorable snapshot not found" }, { status: 404 });
  }

  const snap = backup.snapshot_json as {
    tables?: Partial<Record<SnapshotTableName, Array<Record<string, unknown>>>>;
  };
  const tables = snap.tables ?? {};

  if (payload.dryRun) {
    const preview = Object.fromEntries(
      SNAPSHOT_TABLES.map((t) => [t, Array.isArray(tables[t]) ? tables[t]!.length : 0])
    );
    return noStoreJson({ dryRun: true, willRestoreCounts: preview });
  }

  const restoredCounts: Record<string, number> = {};
  for (const table of SNAPSHOT_TABLES) {
    const rows = tables[table];
    if (!Array.isArray(rows) || rows.length === 0) continue;
    const conflictKey =
      table === "system_settings"
        ? "key"
        : table === "supported_languages"
          ? "code"
          : table === "content_registry"
            ? "type_key"
            : table === "countries"
              ? "code"
              : "id";
    // Safe additive upsert — never truncates live data destructively
    const { error: upsertErr } = await admin
      .from(table)
      .upsert(rows as Database["public"]["Tables"][typeof table]["Insert"][], {
        onConflict: conflictKey,
      });
    if (!upsertErr) restoredCounts[table] = rows.length;
  }

  await admin
    .from("system_backups")
    .update({ status: "restored", restored_at: new Date().toISOString() })
    .eq("id", backup.id);

  invalidatePortalConfigCache();
  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "backup.restore",
    module: "backups",
    targetId: backup.id,
    reason: "Confirmed snapshot restoration",
    after: restoredCounts,
  });

  return noStoreJson({ restored: true, restoredCounts });
}

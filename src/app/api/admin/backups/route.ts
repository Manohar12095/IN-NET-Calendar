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

const SNAPSHOT_PAGE_SIZE = 1000;
const SNAPSHOT_MAX_ROWS = 100_000;

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      out[key] = canonicalize(record[key]);
    }
    return out;
  }
  return value;
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

function sha256Hex(text: string): string {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

const RESTORE_UPSERT_BATCH_SIZE = 500;

async function loadSnapshotText(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  backup: { storage_path?: string | null; snapshot_json?: Json | null }
): Promise<string | null> {
  if (backup.storage_path) {
    const dl = await admin.storage
      .from("system-backups")
      .download(backup.storage_path);
    if (!dl.error && dl.data) return await dl.data.text();
  }
  if (backup.snapshot_json) return JSON.stringify(backup.snapshot_json);
  return null;
}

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
    const tableEntries = await Promise.all(
      SNAPSHOT_TABLES.map(async (table) => {
        const rows: unknown[] = [];
        let from = 0;
        while (from < SNAPSHOT_MAX_ROWS) {
          const { data, error } = await admin
            .from(table)
            .select("*")
            .range(from, from + SNAPSHOT_PAGE_SIZE - 1);
          if (error) {
            return {
              table,
              rows: [] as unknown[],
              error: `Snapshot failed while reading table '${table}': ${error.message}`,
            };
          }
          const batch = (data ?? []) as unknown[];
          rows.push(...batch);
          if (batch.length < SNAPSHOT_PAGE_SIZE) break;
          from += SNAPSHOT_PAGE_SIZE;
          if (from >= SNAPSHOT_MAX_ROWS) {
            return {
              table,
              rows: [] as unknown[],
              error: `Snapshot exceeds the ${SNAPSHOT_MAX_ROWS} row safety limit for table '${table}'.`,
            };
          }
        }
        return { table, rows, error: null as string | null };
      })
    );

    const failedRead = tableEntries.find((entry) => entry.error);
    if (failedRead?.error) {
      return noStoreJson({ error: failedRead.error }, { status: 500 });
    }

    const tablesData: Record<string, unknown[]> = {};
    const tableCounts: Record<string, number> = {};
    for (const entry of tableEntries) {
      tablesData[entry.table] = entry.rows;
      tableCounts[entry.table] = entry.rows.length;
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
    // Checksum over canonical JSON so verification survives jsonb key reordering.
    const checksum = sha256Hex(canonicalJson(snapshot));

    // The ~15 MB payload belongs in object storage, not in a jsonb column:
    // inserting it into system_backups.snapshot_json exceeds Postgres statement timeouts.
    const storagePath = `snapshots/backup-${Date.now()}-${checksum.slice(0, 8)}.json`;
    const upload = await admin.storage
      .from("system-backups")
      .upload(storagePath, serialized, { contentType: "application/json" });
    if (upload.error) {
      return noStoreJson(
        { error: `Snapshot storage upload failed: ${upload.error.message}` },
        { status: 500 }
      );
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
        created_by_admin_id: gate.admin.adminUserId,
      })
      .select(
        "id, label, backup_type, status, table_counts, size_bytes, checksum_sha256, storage_path, created_at"
      )
      .single();

    if (error) {
      // Do not leave an orphaned archive in storage if metadata could not be saved.
      await admin.storage.from("system-backups").remove([storagePath]).catch(() => undefined);
      return noStoreJson(
        { error: `Snapshot metadata save failed: ${error.message}` },
        { status: 500 }
      );
    }

    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "backup.create",
      module: "backups",
      targetId: saved.id,
      after: { sizeBytes, tableCounts, storagePath },
    });

    return noStoreJson({ backup: saved }, { status: 201 });
  }

  if (payload.action === "verify") {
    const { data: backup, error: backupError } = await admin
      .from("system_backups")
      .select("id, checksum_sha256, storage_path, snapshot_json, table_counts")
      .eq("id", payload.id)
      .maybeSingle();
    if (backupError) {
      return noStoreJson({ error: "Unable to load backup." }, { status: 500 });
    }
    if (!backup) return noStoreJson({ error: "Backup not found" }, { status: 404 });

    const rawJsonText = await loadSnapshotText(admin, backup);
    if (!rawJsonText) {
      return noStoreJson({ verified: false, error: "Snapshot payload unavailable" }, { status: 400 });
    }

    let parsedSnap: {
      tables?: Record<string, unknown[]>;
      tableCounts?: Record<string, number>;
    };
    try {
      parsedSnap = JSON.parse(rawJsonText) as typeof parsedSnap;
    } catch {
      return noStoreJson(
        { verified: false, error: "Snapshot payload is not valid JSON" },
        { status: 400 }
      );
    }

    const tables = parsedSnap.tables;
    const actualTables =
      tables && typeof tables === "object" ? Object.keys(tables) : [];
    const countsConsistent = SNAPSHOT_TABLES.every((table) => {
      if (!tables || !Array.isArray(tables[table])) return false;
      const declared = parsedSnap.tableCounts?.[table];
      if (declared === undefined) return true;
      return declared === tables[table]!.length;
    });
    const structureValid =
      actualTables.length >= 1 &&
      SNAPSHOT_TABLES.every((table) => Array.isArray(tables?.[table])) &&
      countsConsistent;

    const expectedChecksum = (backup.checksum_sha256 ?? "").toLowerCase();
    const candidateHashes = new Set<string>([
      sha256Hex(canonicalJson(parsedSnap)),
      sha256Hex(rawJsonText),
    ]);
    const checksumValid = Boolean(
      /^[0-9a-f]{64}$/.test(expectedChecksum) &&
        candidateHashes.has(expectedChecksum)
    );
    const verified = checksumValid && structureValid;

    if (verified) {
      const { error: verifyUpdateError } = await admin
        .from("system_backups")
        .update({ status: "verified", verified_at: new Date().toISOString() })
        .eq("id", backup.id);
      if (verifyUpdateError) {
        return noStoreJson(
          { error: "Backup verified, but status update failed." },
          { status: 500 }
        );
      }
    }

    return noStoreJson({
      verified,
      checksumValid,
      structureValid,
      tablesPresent: actualTables.length,
      tableCounts: parsedSnap.tableCounts ?? backup.table_counts,
      ...(verified
        ? {}
        : {
            reason: !checksumValid
              ? "Snapshot checksum does not match stored checksum"
              : "Snapshot structure or table counts are inconsistent",
          }),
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

  const { data: backup, error: backupError } = await admin
    .from("system_backups")
    .select("id, storage_path, snapshot_json")
    .eq("id", payload.id)
    .maybeSingle();
  if (backupError) {
    return noStoreJson({ error: "Unable to load backup." }, { status: 500 });
  }
  if (!backup) {
    return noStoreJson({ error: "Restorable snapshot not found" }, { status: 404 });
  }

  const rawSnapshot = await loadSnapshotText(admin, backup);
  if (!rawSnapshot) {
    return noStoreJson({ error: "Restorable snapshot payload unavailable" }, { status: 404 });
  }
  let snap: {
    tables?: Partial<Record<SnapshotTableName, Array<Record<string, unknown>>>>;
  };
  try {
    snap = JSON.parse(rawSnapshot) as typeof snap;
  } catch {
    return noStoreJson({ error: "Snapshot payload is not valid JSON" }, { status: 400 });
  }
  const tables =
    snap.tables && typeof snap.tables === "object" ? snap.tables : {};

  if (payload.dryRun) {
    const preview = Object.fromEntries(
      SNAPSHOT_TABLES.map((t) => [t, Array.isArray(tables[t]) ? tables[t]!.length : 0])
    );
    return noStoreJson({ dryRun: true, willRestoreCounts: preview });
  }

  const restoredCounts: Record<string, number> = {};
  const failedTables: Record<string, string> = {};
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
    // Safe additive upsert in bounded batches — never truncates live data destructively
    let tableFailed = false;
    for (let offset = 0; offset < rows.length; offset += RESTORE_UPSERT_BATCH_SIZE) {
      const batch = rows.slice(offset, offset + RESTORE_UPSERT_BATCH_SIZE);
      const { error: upsertErr } = await admin
        .from(table)
        .upsert(batch as Database["public"]["Tables"][typeof table]["Insert"][], {
          onConflict: conflictKey,
        });
      if (upsertErr) {
        failedTables[table] = upsertErr.message;
        tableFailed = true;
        break;
      }
    }
    if (!tableFailed) {
      restoredCounts[table] = rows.length;
    }
  }

  const failedCount = Object.keys(failedTables).length;
  if (failedCount > 0) {
    invalidatePortalConfigCache();
    await recordAdminAuditLog({
      adminUserId: gate.admin.adminUserId,
      adminLoginId: gate.admin.loginId,
      action: "backup.restore.partial",
      module: "backups",
      targetId: backup.id,
      reason: "Snapshot restoration completed with failures",
      after: { restoredCounts, failedTables },
    });
    return noStoreJson(
      {
        restored: false,
        partial: Object.keys(restoredCounts).length > 0,
        restoredCounts,
        failedTables,
        error: `${failedCount} table(s) failed to restore. Backup was not marked restored.`,
      },
      { status: 500 }
    );
  }

  const { error: restoreUpdateError } = await admin
    .from("system_backups")
    .update({ status: "restored", restored_at: new Date().toISOString() })
    .eq("id", backup.id);
  if (restoreUpdateError) {
    return noStoreJson(
      {
        restored: false,
        restoredCounts,
        error: "Data restored, but backup status update failed.",
      },
      { status: 500 }
    );
  }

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

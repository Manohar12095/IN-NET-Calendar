import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireAdminApiAccess } from "@/lib/admin/auth";
import { noStoreJson } from "@/lib/security/request-guard";
import { escapeCsvCell, parseBoundedInt, sanitizeSearchTerm } from "@/lib/security/query";

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "audit_logs.read",
  });
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const mod = url.searchParams.get("module")?.trim() || "";
  const q = sanitizeSearchTerm(url.searchParams.get("q"));
  const page = parseBoundedInt(url.searchParams.get("page"), {
    fallback: 1,
    min: 1,
    max: 100_000,
  });
  const limit = parseBoundedInt(url.searchParams.get("limit"), {
    fallback: 50,
    min: 1,
    max: 100,
  });
  const format = url.searchParams.get("format") || "";
  const offset = (page - 1) * limit;

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("admin_activity_logs")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (mod) query = query.eq("module", mod);
  if (q) {
    query = query.or(
      `admin_login_id.ilike.%${q}%,action.ilike.%${q}%,target_id.ilike.%${q}%`
    );
  }

  const [logsRes, supportLogsRes] = await Promise.all([
    query,
    admin
      .from("admin_support_access_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (format === "csv") {
    const header = "ID,Admin,Action,Module,TargetType,TargetId,Reason,IP,CreatedAt";
    const rows = (logsRes.data ?? []).map((r) =>
      [
        r.id,
        r.admin_login_id,
        r.action,
        r.module,
        r.target_type ?? "",
        r.target_id ?? "",
        r.reason ?? "",
        r.ip ?? "",
        r.created_at,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    return new NextResponse([header, ...rows].join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="innet-admin-audit-logs.csv"',
        "Cache-Control": "no-store",
      },
    });
  }

  return noStoreJson({
    logs: logsRes.data ?? [],
    total: logsRes.count ?? 0,
    page,
    limit,
    supportAccessLogs: supportLogsRes.data ?? [],
  });
}

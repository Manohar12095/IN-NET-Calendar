import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminAuditLogsWorkspace } from "@/components/admin/AdminAuditLogsWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "audit_logs.read" });
  return <AdminAuditLogsWorkspace />;
}

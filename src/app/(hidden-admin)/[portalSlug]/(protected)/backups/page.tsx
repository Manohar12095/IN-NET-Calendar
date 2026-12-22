import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminBackupsWorkspace } from "@/components/admin/AdminBackupsWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminBackupsPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "backup.create" });
  return <AdminBackupsWorkspace />;
}

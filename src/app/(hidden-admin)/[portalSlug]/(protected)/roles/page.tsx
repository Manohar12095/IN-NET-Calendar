import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminRolesWorkspace } from "@/components/admin/AdminRolesWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminRolesPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "admin_roles.manage" });
  return <AdminRolesWorkspace />;
}

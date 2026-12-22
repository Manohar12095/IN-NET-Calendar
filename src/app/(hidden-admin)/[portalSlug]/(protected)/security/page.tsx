import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminSecurityWorkspace } from "@/components/admin/AdminSecurityWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminSecurityPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "security.manage" });
  return <AdminSecurityWorkspace />;
}

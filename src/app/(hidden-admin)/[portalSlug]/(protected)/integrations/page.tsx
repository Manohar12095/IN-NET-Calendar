import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminIntegrationsWorkspace } from "@/components/admin/AdminIntegrationsWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminIntegrationsPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "integrations.manage" });
  return <AdminIntegrationsWorkspace />;
}

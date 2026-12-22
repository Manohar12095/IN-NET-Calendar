import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminCmsWorkspace } from "@/components/admin/AdminCmsWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminCmsPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "cms.read" });
  return <AdminCmsWorkspace />;
}

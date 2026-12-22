import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminGeographyWorkspace } from "@/components/admin/AdminGeographyWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminRegionalCalendarsPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "geography.manage" });
  return <AdminGeographyWorkspace />;
}

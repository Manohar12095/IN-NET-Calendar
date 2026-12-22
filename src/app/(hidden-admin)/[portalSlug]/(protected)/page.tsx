import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminDashboardWorkspace } from "@/components/admin/AdminDashboardWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminDashboardRootPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({
    portalSlug,
    requiredPermission: "dashboard.read",
  });

  return <AdminDashboardWorkspace portalSlug={portalSlug} />;
}

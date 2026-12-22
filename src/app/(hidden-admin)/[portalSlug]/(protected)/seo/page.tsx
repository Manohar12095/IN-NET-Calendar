import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminSeoWorkspace } from "@/components/admin/AdminSeoWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminSeoPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "seo.manage" });
  return <AdminSeoWorkspace />;
}

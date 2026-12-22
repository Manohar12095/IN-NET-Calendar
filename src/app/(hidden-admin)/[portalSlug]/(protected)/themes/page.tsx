import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminThemesWorkspace } from "@/components/admin/AdminThemesWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminThemesPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "themes.read" });
  return <AdminThemesWorkspace />;
}

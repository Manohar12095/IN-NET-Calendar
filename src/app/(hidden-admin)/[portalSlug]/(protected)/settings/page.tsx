import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminSettingsWorkspace } from "@/components/admin/AdminSettingsWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "settings.manage" });
  return <AdminSettingsWorkspace portalSlug={portalSlug} />;
}

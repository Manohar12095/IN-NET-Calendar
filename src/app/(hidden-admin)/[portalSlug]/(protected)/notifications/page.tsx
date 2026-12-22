import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminNotificationsWorkspace } from "@/components/admin/AdminNotificationsWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "notifications.manage" });
  return <AdminNotificationsWorkspace />;
}

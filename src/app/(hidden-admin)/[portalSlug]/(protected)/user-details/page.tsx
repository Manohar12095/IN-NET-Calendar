import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminUsersWorkspace } from "@/components/admin/AdminUsersWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminUserDetailsPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "users.read" });
  return <AdminUsersWorkspace initialDetailView />;
}

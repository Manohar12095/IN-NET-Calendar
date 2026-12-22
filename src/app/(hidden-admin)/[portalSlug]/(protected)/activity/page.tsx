import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminActivityWorkspace } from "@/components/admin/AdminActivityWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminActivityPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "activity.read" });
  return <AdminActivityWorkspace />;
}

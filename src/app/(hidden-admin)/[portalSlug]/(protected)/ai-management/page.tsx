import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminAiWorkspace } from "@/components/admin/AdminAiWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminAiManagementPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "ai.manage" });
  return <AdminAiWorkspace />;
}

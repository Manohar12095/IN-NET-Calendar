import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminSystemHealthWorkspace } from "@/components/admin/AdminSystemHealthWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminSystemHealthPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "system.health" });
  return <AdminSystemHealthWorkspace initialView="health" />;
}

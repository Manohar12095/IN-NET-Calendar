import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminEnquiriesWorkspace } from "@/components/admin/AdminEnquiriesWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminEnquiriesPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "enquiries.read" });
  return <AdminEnquiriesWorkspace />;
}

import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminAnalyticsWorkspace } from "@/components/admin/AdminAnalyticsWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "analytics.read" });
  return <AdminAnalyticsWorkspace />;
}

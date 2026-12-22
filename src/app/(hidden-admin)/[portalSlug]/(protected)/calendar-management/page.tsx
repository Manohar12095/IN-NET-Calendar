import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminGlobalCalendarWorkspace } from "@/components/admin/AdminGlobalCalendarWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminCalendarManagementPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  await requireAdminPageContext({ portalSlug, requiredPermission: "global_calendar.read" });
  return <AdminGlobalCalendarWorkspace mode="calendars" />;
}

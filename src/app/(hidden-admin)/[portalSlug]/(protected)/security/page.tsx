import { redirect } from "next/navigation";
import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { hasPermission } from "@/lib/admin/permissions";
import { AdminSecurityWorkspace } from "@/components/admin/AdminSecurityWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminSecurityPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  const { admin, config } = await requireAdminPageContext({
    portalSlug,
    allowMfaSetupPending: true,
  });

  const canManageSecurity = hasPermission(
    admin.role,
    admin.permissions,
    "security.manage"
  );
  const mustEnrollMfa =
    config.securityConfig.requireAdminMfa && !admin.mfaEnabled;
  if (!canManageSecurity && !mustEnrollMfa) {
    redirect(`/${portalSlug}`);
  }

  return <AdminSecurityWorkspace />;
}

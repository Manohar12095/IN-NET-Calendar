import type { ReactNode } from "react";
import { getVisibleSidebarItems } from "@/lib/admin/permissions";
import { requireAdminPageContext } from "@/lib/admin/page-guard";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  // Individual pages enforce MFA enrollment redirects; the shell layout stays
  // permissive so the security enrollment page itself can render without loops.
  const { admin, config } = await requireAdminPageContext({
    portalSlug,
    allowMfaSetupPending: true,
  });

  const sidebarItems = getVisibleSidebarItems({
    role: admin.role,
    grantedPermissions: admin.permissions,
    hiddenItems: config.sidebarConfig.hiddenItems,
    roleOverrides: config.sidebarConfig.roleOverrides,
    userOverrides: admin.sidebarVisibility,
  });

  return (
    <AdminShell
      portalSlug={portalSlug}
      appName={config.businessDetails.appName}
      globalCalendarVersion={config.globalCalendarVersion}
      maintenanceEnabled={config.maintenanceMode.enabled}
      admin={{
        loginId: admin.loginId,
        displayName: admin.displayName,
        role: admin.role,
        mfaVerified: admin.mfaVerified,
      }}
      sidebarItems={sidebarItems}
    >
      {children}
    </AdminShell>
  );
}

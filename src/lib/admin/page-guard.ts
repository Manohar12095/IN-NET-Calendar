import { redirect } from "next/navigation";
import { getAdminSession, type AdminSessionContext } from "@/lib/admin/auth";
import { hasPermission, type AdminPermission } from "@/lib/admin/permissions";
import { getPortalConfig, type ResolvedPortalConfig } from "@/lib/admin/portal-config";

export async function requireAdminPageContext(params: {
  portalSlug: string;
  requiredPermission?: AdminPermission;
  allowMfaSetupPending?: boolean;
}): Promise<{
  admin: AdminSessionContext;
  config: ResolvedPortalConfig;
}> {
  const config = await getPortalConfig();
  const session = await getAdminSession();
  if (!session) {
    redirect(`/${params.portalSlug}/login`);
  }

  if (
    config.securityConfig.requireAdminMfa &&
    !session.mfaEnabled &&
    !params.allowMfaSetupPending
  ) {
    redirect(`/${params.portalSlug}/security`);
  }

  if (
    params.requiredPermission &&
    !hasPermission(session.role, session.permissions, params.requiredPermission)
  ) {
    redirect(`/${params.portalSlug}`);
  }

  return { admin: session, config };
}

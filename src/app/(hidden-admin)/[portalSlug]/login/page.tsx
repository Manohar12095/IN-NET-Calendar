import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/auth";
import { getPortalConfig } from "@/lib/admin/portal-config";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";

export const dynamic = "force-dynamic";

export default async function HiddenAdminLoginPage({
  params,
}: {
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  const [config, session] = await Promise.all([
    getPortalConfig(),
    getAdminSession(),
  ]);

  if (session) {
    redirect(`/${portalSlug}`);
  }

  return (
    <AdminLoginForm
      portalSlug={portalSlug}
      appName={config.businessDetails.appName}
    />
  );
}

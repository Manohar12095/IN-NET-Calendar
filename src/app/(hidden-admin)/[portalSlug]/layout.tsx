import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getPortalConfig } from "@/lib/admin/portal-config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Control Centre",
  robots: { index: false, follow: false },
};

export default async function HiddenAdminPortalLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ portalSlug: string }>;
}) {
  const { portalSlug } = await params;
  const config = await getPortalConfig();

  if (portalSlug !== config.adminPortalSlug) {
    notFound();
  }

  return <>{children}</>;
}

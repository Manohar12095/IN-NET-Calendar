import { Wrench } from "lucide-react";
import { getPublicSiteMetadata } from "@/lib/admin/portal-config";

export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  const meta = await getPublicSiteMetadata();

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
      <div className="max-w-lg w-full rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-500">
          <Wrench className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold">{meta.businessDetails.appName}</h1>
        <p className="text-sm text-muted-foreground">
          {meta.maintenanceMode.message}
        </p>
        {meta.maintenanceMode.expected_restore ? (
          <p className="text-xs font-medium text-primary">
            Expected restoration: {meta.maintenanceMode.expected_restore}
          </p>
        ) : null}
      </div>
    </div>
  );
}

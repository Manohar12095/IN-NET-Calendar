import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUserContext } from "@/lib/server/user-context";
import { IntegrationsClient } from "@/components/integrations/IntegrationsClient";

export const metadata = {
  title: "Integrations · IN NET Calendar",
};

export default async function IntegrationsPage() {
  const ctx = await getAuthenticatedUserContext();
  if (!ctx) {
    redirect("/login?next=%2Fintegrations");
  }

  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-5xl p-6 text-sm text-muted-foreground">
          Loading integrations…
        </div>
      }
    >
      <IntegrationsClient />
    </Suspense>
  );
}

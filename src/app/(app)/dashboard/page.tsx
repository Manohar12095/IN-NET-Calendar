import { redirect } from "next/navigation";
import { getAuthenticatedUserContext } from "@/lib/server/user-context";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export default async function DashboardPage() {
  const ctx = await getAuthenticatedUserContext();
  if (!ctx) {
    redirect("/login");
  }

  return (
    <DashboardClient
      profile={ctx.profile}
      settings={ctx.settings}
      initialNowIso={new Date().toISOString()}
    />
  );
}

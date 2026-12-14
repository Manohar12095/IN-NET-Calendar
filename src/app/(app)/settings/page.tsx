import { redirect } from "next/navigation";
import { getAuthenticatedUserContext } from "@/lib/server/user-context";
import { SettingsClient } from "@/components/settings/SettingsClient";

export default async function SettingsPage() {
  const ctx = await getAuthenticatedUserContext();
  if (!ctx) {
    redirect("/login");
  }

  return (
    <SettingsClient
      profile={ctx.profile}
      settings={ctx.settings}
      userEmail={ctx.user.email ?? ""}
    />
  );
}

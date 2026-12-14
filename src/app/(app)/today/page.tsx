import { redirect } from "next/navigation";
import { getAuthenticatedUserContext } from "@/lib/server/user-context";
import { TodayWorkspace } from "@/components/tasks/TodayWorkspace";

export default async function TodayPage() {
  const ctx = await getAuthenticatedUserContext();
  if (!ctx) redirect("/login");

  return <TodayWorkspace profile={ctx.profile} settings={ctx.settings} />;
}

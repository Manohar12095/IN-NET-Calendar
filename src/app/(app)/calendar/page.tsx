import { redirect } from "next/navigation";
import { getAuthenticatedUserContext } from "@/lib/server/user-context";
import { CalendarWorkspace } from "@/components/calendar/CalendarWorkspace";

export default async function CalendarPage() {
  const ctx = await getAuthenticatedUserContext();
  if (!ctx) redirect("/login");

  return <CalendarWorkspace profile={ctx.profile} settings={ctx.settings} />;
}

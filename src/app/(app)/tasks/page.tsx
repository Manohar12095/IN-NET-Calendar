import { redirect } from "next/navigation";
import { getAuthenticatedUserContext } from "@/lib/server/user-context";
import { TasksWorkspace } from "@/components/tasks/TasksWorkspace";

export default async function TasksPage() {
  const ctx = await getAuthenticatedUserContext();
  if (!ctx) redirect("/login");

  return <TasksWorkspace profile={ctx.profile} settings={ctx.settings} />;
}

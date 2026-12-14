import { redirect } from "next/navigation";
import { getAuthenticatedUserContext } from "@/lib/server/user-context";
import { TrashWorkspace } from "@/components/tasks/TrashWorkspace";

export default async function TrashPage() {
  const ctx = await getAuthenticatedUserContext();
  if (!ctx) redirect("/login");

  return <TrashWorkspace timezone={ctx.profile.timezone} />;
}

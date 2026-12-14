import { redirect } from "next/navigation";
import { getAuthenticatedUserContext } from "@/lib/server/user-context";
import { SearchWorkspace } from "@/components/search/SearchWorkspace";

export default async function SearchPage() {
  const ctx = await getAuthenticatedUserContext();
  if (!ctx) redirect("/login");

  return <SearchWorkspace profile={ctx.profile} settings={ctx.settings} />;
}

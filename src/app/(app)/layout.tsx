import { redirect } from "next/navigation";
import { getAuthenticatedUserContext } from "@/lib/server/user-context";
import { AppShell } from "@/components/layout/AppShell";

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getAuthenticatedUserContext();
  if (!ctx) {
    redirect("/login");
  }

  if (!ctx.profile.onboarded_at) {
    redirect("/onboarding");
  }

  return (
    <AppShell
      profile={ctx.profile}
      settings={ctx.settings}
      userEmail={ctx.user.email ?? ""}
    >
      {children}
    </AppShell>
  );
}

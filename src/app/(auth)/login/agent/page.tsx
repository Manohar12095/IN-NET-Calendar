import Link from "next/link";
import { ArrowRight, KeyRound, ShieldAlert, UserPlus } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { LoginShell } from "@/components/auth/LoginShell";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default function AgentLoginLandingPage() {
  return (
    <LoginShell
      supabaseConfigured={isSupabaseConfigured()}
      title="Agent Authentication"
      subtitle="Connect an external assistant or automation to a human planning layer"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-primary" />
            Phase 1 UI shell — live agent auth activates in Phase 8
          </span>
          <Badge variant="outline">Shell</Badge>
        </div>

        <Link
          href="/login/agent/register"
          className="group flex items-center justify-between rounded-xl border border-border bg-background/70 p-4 transition-colors hover:border-primary/50 hover:bg-accent/40"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <UserPlus className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Create Agent Account
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Self-register an independent agent identity with zero initial data
                access until linked by a human.
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>

        <Link
          href="/login/agent/redeem"
          className="group flex items-center justify-between rounded-xl border border-border bg-background/70 p-4 transition-colors hover:border-primary/50 hover:bg-accent/40"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                I have an access link
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Redeem an expiring human-issued access token to mint scoped API
                credentials.
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </LoginShell>
  );
}

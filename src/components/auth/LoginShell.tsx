"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, User, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { ConsentAnalyticsTracker } from "@/components/public/ConsentAnalyticsTracker";
import { CookiePreferencesButton } from "@/components/public/CookiePreferencesButton";

interface LoginShellProps {
  children: React.ReactNode;
  supabaseConfigured: boolean;
  title?: string;
  subtitle?: string;
}

export function LoginShell({
  children,
  supabaseConfigured,
  title = "Welcome back",
  subtitle = "Your shared human + AI personal planning layer",
}: LoginShellProps) {
  const pathname = usePathname();
  const isAgentTab = pathname.startsWith("/login/agent");

  return (
    <>
    <div className="pointer-events-auto rounded-2xl border border-border/80 bg-card/88 p-6 shadow-2xl backdrop-blur-xl">
      {/* Two strictly separated tabs: Human Login vs Agent Login (Part 2) */}
      <nav
        aria-label="Login mode"
        className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-muted/80 p-1"
      >
        <Link
          href="/login"
          aria-current={!isAgentTab ? "page" : undefined}
          className={cn(
            "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            !isAgentTab
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <User className="h-4 w-4" />
          Human Login
        </Link>
        <Link
          href="/login/agent"
          aria-current={isAgentTab ? "page" : undefined}
          className={cn(
            "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            isAgentTab
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Bot className="h-4 w-4" />
          Agent Login
        </Link>
      </nav>

      {!supabaseConfigured ? (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Supabase credentials needed</p>
            <p className="mt-0.5 leading-relaxed">
              Add real <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> values to{" "}
              <code className="font-mono">.env.local</code> to enable authentication.
            </p>
          </div>
        </div>
      ) : null}

      <div className="mb-5">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
      </div>

      {children}

      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-border/70 pt-4 text-xs text-muted-foreground">
        <Link href="/terms" prefetch={false} className="hover:text-foreground">
          Terms
        </Link>
        <Link
          href="/privacy"
          prefetch={false}
          className="hover:text-foreground"
        >
          Privacy Policy
        </Link>
        <CookiePreferencesButton />
        <Link href="/docs" prefetch={false} className="hover:text-foreground">
          API Docs
        </Link>
      </div>
    </div>
    <ConsentAnalyticsTracker />
    </>
  );
}

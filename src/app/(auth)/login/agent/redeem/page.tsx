"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Info } from "lucide-react";
import { LoginShell } from "@/components/auth/LoginShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AgentRedeemShellPage() {
  const [token, setToken] = useState("");
  const [shellMessage, setShellMessage] = useState(false);

  function handlePreviewSubmit(e: React.FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    setShellMessage(true);
  }

  return (
    <LoginShell
      supabaseConfigured={true}
      title="Redeem Agent Access Link"
      subtitle="Exchange a human-issued link token for scoped API credentials"
    >
      <div className="space-y-4">
        <Link
          href="/login/agent"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to agent options
        </Link>

        <form onSubmit={handlePreviewSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="agent-access-token">Access link or token</Label>
            <Input
              id="agent-access-token"
              placeholder="innet_link_..."
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </div>

          {shellMessage ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/10 p-3 text-xs text-foreground"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p>
                Phase 1 UI shell active: access-link validation, single-use
                redemption, and <code className="font-mono">innet_sk_...</code>{" "}
                key minting activate in Phase 8.
              </p>
            </div>
          ) : null}

          <Button type="submit" className="w-full" variant="secondary">
            Redeem Access Link (Phase 8)
          </Button>
        </form>
      </div>
    </LoginShell>
  );
}

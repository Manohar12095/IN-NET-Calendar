"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Info } from "lucide-react";
import { LoginShell } from "@/components/auth/LoginShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AgentRegisterShellPage() {
  const [displayName, setDisplayName] = useState("");
  const [description, setDescription] = useState("");
  const [shellMessage, setShellMessage] = useState(false);

  function handlePreviewSubmit(e: React.FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    setShellMessage(true);
  }

  return (
    <LoginShell
      supabaseConfigured={true}
      title="Create Agent Account"
      subtitle="Self-registered agent identity (Phase 8 activation)"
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
            <Label htmlFor="agent-display-name">Agent display name</Label>
            <Input
              id="agent-display-name"
              placeholder="e.g., Study Assistant Bot"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="agent-description">Description</Label>
            <Input
              id="agent-description"
              placeholder="What will this agent do for users?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {shellMessage ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/10 p-3 text-xs text-foreground"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p>
                Phase 1 UI shell active: self-registration and{" "}
                <code className="font-mono">403</code> unlinked-agent enforcement
                will be wired in Phase 8.
              </p>
            </div>
          ) : null}

          <Button type="submit" className="w-full" variant="secondary">
            Register Agent Identity (Phase 8)
          </Button>
        </form>
      </div>
    </LoginShell>
  );
}

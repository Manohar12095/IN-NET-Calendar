"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Loader2, ShieldAlert } from "lucide-react";
import { LoginShell } from "@/components/auth/LoginShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface RegisterResult {
  agentAccountId: string;
  displayName: string;
  keyPrefix: string;
  rawKey: string;
  linked: boolean;
  message: string;
}

export default function AgentRegisterPage() {
  const [displayName, setDisplayName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<RegisterResult | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/agents/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName.trim(),
          description: description.trim() || null,
        }),
      });
      const data = (await res.json()) as RegisterResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Agent registration failed");
      }
      setResult(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <LoginShell
      supabaseConfigured={true}
      title="Create Agent Account"
      subtitle="Register an unlinked agent identity (returns 403 until a human links it)"
    >
      <div className="space-y-4">
        <Link
          href="/login/agent"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to agent options
        </Link>

        {result ? (
          <div className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-300">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Unlinked Agent Created (HTTP 403 Pending Approval)
            </div>
            <p className="text-muted-foreground">{result.message}</p>

            <div className="space-y-1">
              <span className="font-medium text-foreground">
                1. Share this Agent Account ID with the human user:
              </span>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-background p-2 font-mono text-[11px]">
                <span className="min-w-0 flex-1 break-all">{result.agentAccountId}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await navigator.clipboard.writeText(result.agentAccountId);
                    setCopiedId(true);
                    setTimeout(() => setCopiedId(false), 2000);
                  }}
                >
                  {copiedId ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>

            <div className="space-y-1">
              <span className="font-medium text-foreground">
                2. Save your Bearer API Key (shown once):
              </span>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-background p-2 font-mono text-[11px]">
                <span className="min-w-0 flex-1 break-all">{result.rawKey}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await navigator.clipboard.writeText(result.rawKey);
                    setCopiedKey(true);
                    setTimeout(() => setCopiedKey(false), 2000);
                  }}
                >
                  {copiedKey ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="agent-display-name">Agent display name</Label>
              <Input
                id="agent-display-name"
                placeholder="e.g., Study Assistant Bot"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                minLength={2}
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

            {errorMsg ? (
              <div
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300"
              >
                {errorMsg}
              </div>
            ) : null}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Register Unlinked Agent Identity
            </Button>
          </form>
        )}
      </div>
    </LoginShell>
  );
}

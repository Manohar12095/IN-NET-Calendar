"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Copy, KeyRound, Loader2 } from "lucide-react";
import { LoginShell } from "@/components/auth/LoginShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface RedeemResult {
  agentAccountId: string;
  displayName: string;
  rawKey: string;
  linked: boolean;
  scopes: Record<string, boolean>;
}

function AgentRedeemForm() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState("");
  const [agentName, setAgentName] = useState("External Agent");
  const [agentDescription, setAgentDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<RedeemResult | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const qToken = searchParams.get("token");
    if (qToken) {
      setToken(qToken);
    }
  }, [searchParams]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/agents/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: token.trim(),
          agent_name: agentName.trim() || "Connected Agent",
          agent_description: agentDescription.trim() || null,
        }),
      });
      const data = (await res.json()) as RedeemResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to redeem access link");
      }
      setResult(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Redemption failed");
    } finally {
      setLoading(false);
    }
  }

  async function copyKey(): Promise<void> {
    if (!result?.rawKey) return;
    await navigator.clipboard.writeText(result.rawKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-4">
      <Link
        href="/login/agent"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to agent options
      </Link>

      {result ? (
        <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs">
          <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
            <KeyRound className="h-4 w-4" />
            Access Link Redeemed — Copy API Key Now
          </div>
          <p className="text-muted-foreground">
            This secret key is displayed once and stored hashed with Argon2id. Use it as{" "}
            <code className="font-mono">Authorization: Bearer ...</code> against{" "}
            <code className="font-mono">/api/v1/*</code> or{" "}
            <code className="font-mono">/api/mcp</code>.
          </p>
          <div className="flex items-center gap-2 rounded-lg border border-border bg-background p-2 font-mono text-[11px]">
            <span className="min-w-0 flex-1 break-all">{result.rawKey}</span>
            <Button type="button" size="sm" variant="outline" onClick={copyKey}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            </Button>
          </div>
          <div className="text-[11px] text-muted-foreground">
            Granted scopes:{" "}
            {Object.entries(result.scopes)
              .filter(([, allowed]) => allowed)
              .map(([scope]) => scope)
              .join(", ") || "read"}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="agent-access-token">Access link or token</Label>
            <Input
              id="agent-access-token"
              placeholder="innet_link_..."
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="agent-name">Agent display name</Label>
            <Input
              id="agent-name"
              placeholder="e.g., Claude Desktop Planner"
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="agent-desc">Purpose (optional)</Label>
            <Input
              id="agent-desc"
              placeholder="Sync study sessions and daily tasks"
              value={agentDescription}
              onChange={(e) => setAgentDescription(e.target.value)}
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
            Redeem One-Time Access Link
          </Button>
        </form>
      )}
    </div>
  );
}

export default function AgentRedeemPage() {
  return (
    <LoginShell
      supabaseConfigured={true}
      title="Redeem Agent Access Link"
      subtitle="Exchange a single-use human-issued link token for scoped API credentials"
    >
      <Suspense fallback={<div className="py-6 text-xs text-muted-foreground">Loading...</div>}>
        <AgentRedeemForm />
      </Suspense>
    </LoginShell>
  );
}

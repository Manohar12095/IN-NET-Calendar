"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, RotateCcw, ShieldAlert, Sparkles, X } from "lucide-react";

interface ConfirmationRequiredOutput {
  status: "confirmation_required";
  summary: string;
  payload: Record<string, unknown>;
}

interface AppliedActionOutput {
  status: "applied";
  actionType?: string;
  auditLogId?: string | null;
  summary: string;
}

export type ToolActionResult =
  | ConfirmationRequiredOutput
  | AppliedActionOutput
  | Record<string, unknown>;

function isConfirmationOutput(
  value: unknown
): value is ConfirmationRequiredOutput {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    (value as Record<string, unknown>).status === "confirmation_required" &&
    typeof (value as Record<string, unknown>).summary === "string"
  );
}

function isAppliedOutput(value: unknown): value is AppliedActionOutput {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    (value as Record<string, unknown>).status === "applied" &&
    typeof (value as Record<string, unknown>).summary === "string"
  );
}

export function ConfirmActionCard({
  output,
}: {
  output: unknown;
}) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [appliedState, setAppliedState] = useState<AppliedActionOutput | null>(
    isAppliedOutput(output) ? output : null
  );
  const [undone, setUndone] = useState(false);

  const invalidatePlannerQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["tasks"] }),
      queryClient.invalidateQueries({ queryKey: ["events"] }),
      queryClient.invalidateQueries({ queryKey: ["calendar"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
      queryClient.invalidateQueries({ queryKey: ["trash"] }),
      queryClient.invalidateQueries({ queryKey: ["reminders"] }),
      queryClient.invalidateQueries({ queryKey: ["search"] }),
    ]);
  };

  const handleConfirm = async () => {
    if (!isConfirmationOutput(output)) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/ai/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(output.payload),
      });
      const data = (await res.json()) as AppliedActionOutput & { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to apply action");
      }
      setAppliedState(data);
      await invalidatePlannerQueries();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to apply");
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async () => {
    if (!appliedState?.auditLogId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/ai/undo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ auditLogId: appliedState.auditLogId }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Undo failed");
      }
      setUndone(true);
      await invalidatePlannerQueries();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Undo failed");
    } finally {
      setBusy(false);
    }
  };

  if (undone) {
    return (
      <div className="my-2 flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        <RotateCcw className="h-3.5 w-3.5 shrink-0" />
        <span>Reverted: {appliedState?.summary}</span>
      </div>
    );
  }

  if (appliedState) {
    return (
      <div className="my-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-300">
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>{appliedState.summary}</span>
          </div>
          {appliedState.auditLogId && (
            <button
              type="button"
              disabled={busy}
              onClick={handleUndo}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground transition hover:bg-muted disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RotateCcw className="h-3 w-3" />
              )}
              Undo
            </button>
          )}
        </div>
        {errorMsg && <p className="mt-1 text-red-500">{errorMsg}</p>}
      </div>
    );
  }

  if (!isConfirmationOutput(output)) {
    return null;
  }

  if (dismissed) {
    return (
      <div className="my-2 rounded-xl border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
        Cancelled proposed change: {output.summary}
      </div>
    );
  }

  return (
    <div className="my-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
      <div className="flex items-start gap-2">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 font-semibold text-foreground">
            <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            Confirm AI Change
          </div>
          <p className="mt-1 text-muted-foreground">{output.summary}</p>
          {errorMsg && <p className="mt-1 text-red-500">{errorMsg}</p>}
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-foreground px-3 py-1.5 text-[11px] font-medium text-background transition hover:opacity-90 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Check className="h-3 w-3" />
              )}
              Approve &amp; Apply
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setDismissed(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground disabled:opacity-50"
            >
              <X className="h-3 w-3" />
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

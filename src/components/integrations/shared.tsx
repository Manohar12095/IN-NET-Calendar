"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Gamepad2,
  Hash,
  Inbox,
  Mail,
  MessageCircle,
  Send,
  Webhook,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { IntegrationProvider } from "@/lib/integrations/types";

export async function apiRequest<T>(
  url: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!response.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Request failed with status ${response.status}`
    );
  }
  return data as T;
}

export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function providerIcon(provider: string): LucideIcon {
  switch (provider) {
    case "telegram":
      return Send;
    case "whatsapp":
      return MessageCircle;
    case "gmail":
      return Mail;
    case "outlook":
      return Inbox;
    case "slack":
      return Hash;
    case "discord":
      return Gamepad2;
    default:
      return Webhook;
  }
}

export const PROVIDER_LABEL: Record<string, string> = {
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  gmail: "Gmail",
  outlook: "Outlook",
  slack: "Slack",
  discord: "Discord",
  webhook: "Custom webhook",
};

export function ProviderIcon({
  provider,
  className,
}: {
  provider: IntegrationProvider | string;
  className?: string;
}) {
  const Icon = providerIcon(provider);
  return <Icon className={cn("h-4 w-4", className)} aria-hidden="true" />;
}

export function CopyButton({
  value,
  label = "Copy",
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = value;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      } catch {
        // Clipboard unavailable — ignore.
      }
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleCopy}
      className={className}
      title={`Copy ${label.toLowerCase()}`}
    >
      {copied ? (
        <>
          <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-500" />
          Copied
        </>
      ) : (
        <>
          <Copy className="mr-1.5 h-3.5 w-3.5" />
          {label}
        </>
      )}
    </Button>
  );
}

export function SecretReveal({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
        {label}
      </p>
      <div className="mt-1.5 flex items-start gap-2">
        <code className="min-w-0 flex-1 break-all rounded bg-background/70 px-2 py-1.5 font-mono text-xs text-foreground">
          {value}
        </code>
        <CopyButton value={value} />
      </div>
      {hint ? (
        <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

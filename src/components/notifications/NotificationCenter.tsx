"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatInTimeZone } from "date-fns-tz";
import { Bell, BellRing, CheckCheck } from "lucide-react";
import type { NotificationRow } from "@/types/database";
import { Button } from "@/components/ui/button";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function NotificationCenter({ timezone }: { timezone: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [pushMessage, setPushMessage] = useState<string | null>(null);

  const notifQuery = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => {
      const res = await fetch("/api/notifications");
      if (!res.ok) return { notifications: [], unreadCount: 0 };
      return (await res.json()) as {
        notifications: NotificationRow[];
        unreadCount: number;
      };
    },
    refetchInterval: 60_000,
  });

  async function markAllRead(): Promise<void> {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mark_all: true }),
    });
    void qc.invalidateQueries({ queryKey: ["notifications"] });
  }

  async function enablePush(): Promise<void> {
    setPushMessage(null);
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      setPushMessage("Web Push not supported in this browser.");
      return;
    }

    const cfgRes = await fetch("/api/reminders/subscribe");
    const cfg = (await cfgRes.json()) as {
      vapidPublicKey: string | null;
      pushConfigured: boolean;
    };

    if (!cfg.pushConfigured || !cfg.vapidPublicKey) {
      setPushMessage(
        "Add NEXT_PUBLIC_VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY to enable push."
      );
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setPushMessage("Notification permission denied.");
      return;
    }

    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(cfg.vapidPublicKey),
    });

    await fetch("/api/reminders/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sub.toJSON()),
    });
    setPushMessage("Push notifications enabled on this device.");
  }

  const unread = notifQuery.data?.unreadCount ?? 0;
  const list = notifQuery.data?.notifications ?? [];

  return (
    <div className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Notifications (${unread} unread)`}
        onClick={() => setOpen((o) => !o)}
        className="relative"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 ? (
          <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </Button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-2xl border border-border bg-card p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between border-b border-border pb-2">
            <span className="text-xs font-semibold">Notifications</span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => void enablePush()}
                className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-primary hover:bg-primary/10 cursor-pointer"
              >
                <BellRing className="h-3 w-3" />
                Enable Push
              </button>
              {unread > 0 ? (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  <CheckCheck className="h-3 w-3" />
                  Read all
                </button>
              ) : null}
            </div>
          </div>

          {pushMessage ? (
            <p className="mb-2 rounded-lg bg-muted px-2.5 py-1.5 text-[11px] text-muted-foreground">
              {pushMessage}
            </p>
          ) : null}

          <div className="max-h-72 space-y-1.5 overflow-y-auto">
            {list.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No notifications yet.
              </p>
            ) : (
              list.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-lg border p-2.5 text-xs ${
                    n.read_at
                      ? "border-border bg-background/50 text-muted-foreground"
                      : "border-primary/30 bg-primary/5 text-foreground"
                  }`}
                >
                  <p className="font-medium">{n.title}</p>
                  {n.body ? (
                    <p className="mt-0.5 text-[11px] opacity-85">{n.body}</p>
                  ) : null}
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {formatInTimeZone(
                      new Date(n.created_at),
                      timezone,
                      "MMM d, HH:mm"
                    )}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

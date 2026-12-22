"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";

const CONSENT_STORAGE_KEY = "innet_analytics_consent_v1";
const SESSION_STORAGE_KEY = "innet_visitor_session_v1";

export function ConsentAnalyticsTracker({
  cookieConsentEnabled = true,
}: {
  cookieConsentEnabled?: boolean;
}) {
  const pathname = usePathname();
  const [consent, setConsent] = useState<"unknown" | "granted" | "denied">("unknown");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (saved === "granted" || saved === "denied") {
        setConsent(saved);
      } else if (!cookieConsentEnabled) {
        setConsent("denied");
      }
    } catch {
      // Ignore storage access errors
    }
  }, [cookieConsentEnabled]);

  useEffect(() => {
    if (consent !== "granted") return;
    try {
      let sid = window.localStorage.getItem(SESSION_STORAGE_KEY);
      const isReturning = Boolean(sid);
      if (!sid) {
        sid = `vis-${crypto.randomUUID()}`;
        window.localStorage.setItem(SESSION_STORAGE_KEY, sid);
      }
      const ua = navigator.userAgent;
      const isMobile = /Mobi|Android/i.test(ua);
      const browserName = /Edg/i.test(ua)
        ? "Edge"
        : /Chrome/i.test(ua)
          ? "Chrome"
          : /Firefox/i.test(ua)
            ? "Firefox"
            : /Safari/i.test(ua)
              ? "Safari"
              : "Other";
      void fetch("/api/analytics/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionKey: sid,
          path: pathname || "/",
          eventType: "page_view",
          referrer: document.referrer || null,
          deviceCategory: isMobile ? "mobile" : "desktop",
          browserName,
          isReturning,
          analyticsConsent: true,
        }),
      });
    } catch {
      // Ignore non-fatal analytics failure
    }
  }, [consent, pathname]);

  if (!cookieConsentEnabled || consent !== "unknown") {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-2xl rounded-xl border border-border bg-card/95 backdrop-blur p-4 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="text-xs text-muted-foreground space-y-1">
        <p className="font-semibold text-foreground">
          Privacy & Analytics Preferences
        </p>
        <p>
          Essential session cookies keep IN NET Calendar working. Optional analytics help us improve calendar views and regional guides without fingerprinting.{" "}
          <Link href="/privacy" className="text-primary underline">
            Privacy Policy
          </Link>
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            window.localStorage.setItem(CONSENT_STORAGE_KEY, "denied");
            setConsent("denied");
          }}
        >
          Essential Only
        </Button>
        <Button
          size="sm"
          onClick={() => {
            window.localStorage.setItem(CONSENT_STORAGE_KEY, "granted");
            setConsent("granted");
          }}
        >
          Accept Analytics
        </Button>
      </div>
    </div>
  );
}

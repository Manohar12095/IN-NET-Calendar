"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  ANALYTICS_CONSENT_STORAGE_KEY,
  CONSENT_POLICY_VERSION,
  COOKIE_PREFERENCES_EVENT,
  VISITOR_SESSION_STORAGE_KEY,
  parseStoredConsent,
  type AnalyticsConsent,
} from "@/lib/privacy/consent";

export function ConsentAnalyticsTracker({
  cookieConsentEnabled = true,
}: {
  cookieConsentEnabled?: boolean;
}) {
  const pathname = usePathname();
  const [consent, setConsent] = useState<"unknown" | AnalyticsConsent>("unknown");
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = parseStoredConsent(
        window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY)
      );
      if (saved) {
        setConsent(saved);
      } else if (!cookieConsentEnabled) {
        setConsent("denied");
      }
    } catch {
      // Ignore storage access errors
    }
  }, [cookieConsentEnabled]);

  useEffect(() => {
    const onOpenPreferences = () => setPreferencesOpen(true);
    window.addEventListener(COOKIE_PREFERENCES_EVENT, onOpenPreferences);
    return () =>
      window.removeEventListener(COOKIE_PREFERENCES_EVENT, onOpenPreferences);
  }, []);

  useEffect(() => {
    if (consent !== "granted") return;
    try {
      let sid = window.localStorage.getItem(VISITOR_SESSION_STORAGE_KEY);
      const isReturning = Boolean(sid);
      if (!sid) {
        sid = `vis-${crypto.randomUUID()}`;
        window.localStorage.setItem(VISITOR_SESSION_STORAGE_KEY, sid);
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

  function chooseConsent(next: AnalyticsConsent): void {
    try {
      window.localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors; state still updates for this page view
    }
    setConsent(next);
    setPreferencesOpen(false);

    let sessionKey: string | undefined;
    try {
      sessionKey =
        window.localStorage.getItem(VISITOR_SESSION_STORAGE_KEY) ?? undefined;
    } catch {
      sessionKey = undefined;
    }

    void fetch("/api/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        analytics: next === "granted",
        sessionKey,
        policyVersion: CONSENT_POLICY_VERSION,
        source: "public_banner",
      }),
    }).catch(() => {
      // Consent choice is already stored locally; server audit is best-effort.
    });
  }

  const showBanner =
    preferencesOpen || (cookieConsentEnabled && consent === "unknown");
  if (!showBanner) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-label="Privacy and analytics preferences"
      className="fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-2xl rounded-xl border border-border bg-card/95 p-4 shadow-xl backdrop-blur flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="text-xs text-muted-foreground space-y-1">
        <p className="font-semibold text-foreground">
          Privacy &amp; Analytics Preferences
        </p>
        <p>
          Essential session cookies keep IN NET Calendar working. Optional
          analytics help us improve calendar views and regional guides without
          fingerprinting or advertising trackers.{" "}
          <Link href="/privacy" className="text-primary underline">
            Privacy Policy
          </Link>{" "}
          ·{" "}
          <Link href="/cookies" className="text-primary underline">
            Cookie Policy
          </Link>
        </p>
        {consent !== "unknown" ? (
          <p className="text-[11px]">
            Current choice:{" "}
            <span className="font-medium text-foreground">
              {consent === "granted"
                ? "Optional analytics accepted"
                : "Essential only"}
            </span>
            .
          </p>
        ) : null}
        {!cookieConsentEnabled ? (
          <p className="text-[11px]">
            Optional analytics are currently disabled by the site operator.
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {preferencesOpen && consent !== "unknown" ? (
          <button
            type="button"
            onClick={() => setPreferencesOpen(false)}
            className="cursor-pointer px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            Close
          </button>
        ) : null}
        <Button
          size="sm"
          variant="outline"
          onClick={() => chooseConsent("denied")}
        >
          Essential Only
        </Button>
        <Button
          size="sm"
          disabled={!cookieConsentEnabled}
          onClick={() => chooseConsent("granted")}
        >
          Accept Analytics
        </Button>
      </div>
    </div>
  );
}

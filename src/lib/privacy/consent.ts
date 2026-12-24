import { LEGAL_VERSION } from "@/lib/commercial/legal";

export const ANALYTICS_CONSENT_STORAGE_KEY = "innet_analytics_consent_v1";
export const VISITOR_SESSION_STORAGE_KEY = "innet_visitor_session_v1";
export const COOKIE_PREFERENCES_EVENT = "innet:open-cookie-preferences";
export const CONSENT_POLICY_VERSION = LEGAL_VERSION;

export type AnalyticsConsent = "granted" | "denied";

export function parseStoredConsent(value: string | null): AnalyticsConsent | null {
  if (value === "granted" || value === "denied") return value;
  return null;
}

/**
 * Dispatches a window event that the mounted ConsentAnalyticsTracker listens to
 * so visitors can reopen and change their cookie/analytics choices from any
 * public footer or legal page.
 */
export function openCookiePreferences(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(COOKIE_PREFERENCES_EVENT));
}

/**
 * Commercial & legal metadata shared by public legal pages, signup acceptance
 * records, and consent logging. Update the version/date together whenever any
 * policy material changes.
 */
export const PRODUCT_NAME = "IN NET Calendar";
export const COMPANY_NAME = "IN NET CREATIONS";
export const SUPPORT_EMAIL = "innetcreations@gmail.com";
export const GOVERNING_LAW = "the laws of India";
export const GOVERNING_COURTS = "courts located in Tamil Nadu, India";

/** ISO date used for stored acceptance/consent records. */
export const LEGAL_VERSION = "2026-12-24";
/** Human-readable date shown on policy pages. */
export const LEGAL_LAST_UPDATED = "December 24, 2026";

export const LEGAL_ROUTES = {
  terms: "/terms",
  privacy: "/privacy",
  cookies: "/cookies",
  refund: "/refund-policy",
  acceptableUse: "/acceptable-use",
  security: "/security",
  support: "/support",
  pricing: "/pricing",
  status: "/status",
} as const;

export type LegalRouteKey = keyof typeof LEGAL_ROUTES;

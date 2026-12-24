export const PLAN_IDS = ["free"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export interface CommercialPlan {
  id: PlanId;
  name: string;
  tagline: string;
  /** Price in INR. IN NET Calendar is currently offered as a single free plan. */
  priceInr: number;
  priceNote: string;
  supportTarget: string;
  features: readonly string[];
  ctaLabel: string;
  ctaHref: string;
}

/**
 * Single source of truth for IN NET Calendar plans. The product is currently
 * offered free of charge with no paid tiers; keep pricing copy, support targets
 * and public CTAs aligned with this catalogue.
 */
export const FREE_PLAN: CommercialPlan = {
  id: "free",
  name: "Free",
  tagline: "Everything you need to organise your days — at no cost.",
  priceInr: 0,
  priceNote: "Free to use. No card required.",
  supportTarget: "Email support within 2 business days",
  features: [
    "Full personal calendar with 9 calendar views",
    "Tasks, reminders, dynamic urgency and quiet hours",
    "Global holidays plus regional and Tamil Nadu festival catalogs",
    "AI planning assistant and timetable import (fair-use limits apply)",
    "ICS subscription feed and browser push reminders",
    "Developer API, MCP and webhook access (fair-use limits apply)",
    "Calendar sync where provider connections are enabled",
    "Consent-based visitor experience with no advertising trackers",
  ],
  ctaLabel: "Create free account",
  ctaHref: "/login?mode=signup",
};

export const COMMERCIAL_PLANS: readonly CommercialPlan[] = [FREE_PLAN];

export function getPlanById(
  id: string | null | undefined
): CommercialPlan | undefined {
  if (!id) return undefined;
  return id.trim().toLowerCase() === FREE_PLAN.id ? FREE_PLAN : undefined;
}

import { afterEach, describe, expect, it } from "vitest";
import {
  COMPANY_NAME,
  GOVERNING_COURTS,
  GOVERNING_LAW,
  LEGAL_LAST_UPDATED,
  LEGAL_ROUTES,
  LEGAL_VERSION,
  PRODUCT_NAME,
  SUPPORT_EMAIL,
} from "@/lib/commercial/legal";
import {
  COMMERCIAL_PLANS,
  FREE_PLAN,
  PLAN_IDS,
  getPlanById,
} from "@/lib/commercial/plans";
import {
  parseStoredConsent,
  COOKIE_PREFERENCES_EVENT,
  ANALYTICS_CONSENT_STORAGE_KEY,
} from "@/lib/privacy/consent";
import { checkRateLimit, getRateLimitBackend } from "@/lib/security/distributed-rate-limit";
import { resetRateLimitBucketsForTest } from "@/lib/security/request-guard";
import { isPublicViewablePath } from "@/lib/supabase/middleware";
import { humanSignupSchema } from "@/lib/schemas/auth";

const ORIGINAL_UPSTASH_ENV = {
  UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
  UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
  KV_REST_API_URL: process.env.KV_REST_API_URL,
  KV_REST_API_TOKEN: process.env.KV_REST_API_TOKEN,
};

afterEach(() => {
  for (const [key, value] of Object.entries(ORIGINAL_UPSTASH_ENV)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  resetRateLimitBucketsForTest();
});

describe("Free-only plan catalogue", () => {
  it("exposes a single Free plan with no paid tiers", () => {
    expect(PLAN_IDS).toEqual(["free"]);
    expect(COMMERCIAL_PLANS).toHaveLength(1);
    expect(COMMERCIAL_PLANS[0]).toBe(FREE_PLAN);
    expect(COMMERCIAL_PLANS.map((plan) => plan.id)).toEqual(["free"]);
    expect(FREE_PLAN.name).toBe("Free");
    expect(FREE_PLAN.priceInr).toBe(0);
    expect(FREE_PLAN.ctaHref).toBe("/login?mode=signup");
    expect(FREE_PLAN.features.length).toBeGreaterThanOrEqual(5);
    expect(FREE_PLAN.features.join(" ")).toMatch(/AI planning assistant/i);
    expect(FREE_PLAN.features.join(" ")).toMatch(/API/i);

    expect(getPlanById("free")?.id).toBe("free");
    expect(getPlanById("FREE")?.id).toBe("free");
    expect(getPlanById("pro")).toBeUndefined();
    expect(getPlanById("business")).toBeUndefined();
    expect(getPlanById("enterprise")).toBeUndefined();
    expect(getPlanById(null)).toBeUndefined();
  });
});

describe("Legal metadata & public commercial routes", () => {
  it("keeps policy version/date and contact details consistent", () => {
    expect(LEGAL_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(LEGAL_LAST_UPDATED).toBe("December 24, 2026");
    expect(PRODUCT_NAME).toBe("IN NET Calendar");
    expect(COMPANY_NAME).toBe("IN NET CREATIONS");
    expect(SUPPORT_EMAIL).toBe("innetcreations@gmail.com");
    expect(GOVERNING_LAW).toContain("India");
    expect(GOVERNING_COURTS).toContain("Tamil Nadu");
    expect(LEGAL_ROUTES.terms).toBe("/terms");
    expect(LEGAL_ROUTES.refund).toBe("/refund-policy");
    expect(LEGAL_ROUTES.acceptableUse).toBe("/acceptable-use");
  });

  it("allows all commercial and legal routes through public middleware", () => {
    for (const route of Object.values(LEGAL_ROUTES)) {
      expect(isPublicViewablePath(route)).toBe(true);
      expect(isPublicViewablePath(`${route}/nested`)).toBe(true);
    }
    expect(isPublicViewablePath("/dashboard")).toBe(false);
  });

  it("requires signup Terms acceptance in the schema", () => {
    const base = {
      email: "buyer@example.com",
      password: "password123",
      confirmPassword: "password123",
    };
    expect(humanSignupSchema.safeParse(base).success).toBe(false);
    expect(
      humanSignupSchema.safeParse({ ...base, acceptTerms: false }).success
    ).toBe(false);
    expect(
      humanSignupSchema.safeParse({ ...base, acceptTerms: true }).success
    ).toBe(true);
  });
});

describe("Privacy consent helpers", () => {
  it("parses only explicit granted/denied choices", () => {
    expect(ANALYTICS_CONSENT_STORAGE_KEY).toBe("innet_analytics_consent_v1");
    expect(COOKIE_PREFERENCES_EVENT).toContain("cookie-preferences");
    expect(parseStoredConsent("granted")).toBe("granted");
    expect(parseStoredConsent("denied")).toBe("denied");
    expect(parseStoredConsent("yes")).toBeNull();
    expect(parseStoredConsent(null)).toBeNull();
  });
});

describe("Distributed rate limiting fallback", () => {
  it("falls back to bounded in-memory limiter when Upstash env is absent", async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    resetRateLimitBucketsForTest();

    expect(getRateLimitBackend()).toBe("memory");
    const first = await checkRateLimit("commercial:test-key", 2, 60_000);
    const second = await checkRateLimit("commercial:test-key", 2, 60_000);
    const third = await checkRateLimit("commercial:test-key", 2, 60_000);

    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });
});

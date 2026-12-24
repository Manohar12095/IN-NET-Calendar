import { describe, expect, it } from "vitest";
import {
  buildAuthRedirectUrl,
  getSafeRedirectPath,
} from "@/lib/auth-redirect";
import { describeAuthError } from "@/lib/auth-errors";
import {
  formatClockInTimezone,
  getCalendarDayKey,
  getDateKeyInTimezone,
  getGreetingForHour,
  getGreetingInTimezone,
  getMiniCalendarDays,
  parseMonthAnchorInTimezone,
} from "@/lib/date/timezone";
import {
  forgotPasswordSchema,
  humanLoginSchema,
  humanSignupSchema,
  resetPasswordSchema,
} from "@/lib/schemas/auth";
import {
  isSafeHttpsUrl,
  isValidTimeZone,
  profileOnboardingSchema,
  profileUpdateSchema,
} from "@/lib/schemas/profile";
import { settingsUpdateSchema } from "@/lib/schemas/settings";
import {
  checkSlidingWindowRateLimit,
  parseJsonBodyWithLimit,
  resetRateLimitBucketsForTest,
  verifySameOriginMutation,
} from "@/lib/security/request-guard";
import {
  isApiKeyPath,
  isPublicAuthPath,
  isPublicViewablePath,
  resolveRequestOrigin,
} from "@/lib/supabase/middleware";
import { NextRequest } from "next/server";
import {
  SPLINE_DESKTOP_MAX_PIXEL_RATIO,
  SPLINE_MOBILE_MAX_PIXEL_RATIO,
  SPLINE_SCENES,
  SPLINE_VIEWER_SCRIPT_SRC,
  getSplineRenderScale,
  shouldEnableSpline,
} from "@/lib/brand/spline-scenes";
import { isSupabaseConfigured } from "@/lib/env";

describe("Phase 1 — Auth & Open-Redirect Security Guards", () => {
  it("accepts safe relative paths and blocks open-redirect bypass vectors", () => {
    expect(getSafeRedirectPath("/dashboard")).toBe("/dashboard");
    expect(getSafeRedirectPath("/settings?tab=profile")).toBe(
      "/settings?tab=profile"
    );
    expect(getSafeRedirectPath("//evil.example.com")).toBe("/dashboard");
    expect(getSafeRedirectPath("/\\evil.example.com")).toBe("/dashboard");
    expect(getSafeRedirectPath("/%2f/evil.example.com")).toBe("/dashboard");
    expect(getSafeRedirectPath("/%5cevil.example.com")).toBe("/dashboard");
    expect(getSafeRedirectPath("https://evil.example.com")).toBe("/dashboard");
    expect(getSafeRedirectPath("/dashboard\r\nSet-Cookie:evil=1")).toBe(
      "/dashboard"
    );
    expect(getSafeRedirectPath(undefined)).toBe("/dashboard");
  });

  it("classifies public auth routes and API key routes accurately", () => {
    expect(isPublicAuthPath("/login")).toBe(true);
    expect(isPublicAuthPath("/login/agent")).toBe(true);
    expect(isPublicAuthPath("/login/agent/register")).toBe(true);
    expect(isPublicAuthPath("/login/agent/redeem")).toBe(true);
    expect(isPublicAuthPath("/forgot-password")).toBe(true);
    expect(isPublicAuthPath("/auth/callback")).toBe(true);
    expect(isPublicAuthPath("/dashboard")).toBe(false);

    expect(isApiKeyPath("/api/v1/tasks")).toBe(true);
    expect(isApiKeyPath("/api/mcp")).toBe(true);
    expect(isApiKeyPath("/api/profile")).toBe(false);

    expect(isPublicViewablePath("/privacy")).toBe(true);
    expect(isPublicViewablePath("/privacy/")).toBe(true);
    expect(isPublicViewablePath("/docs")).toBe(true);
    expect(isPublicViewablePath("/dashboard")).toBe(false);
  });

  it("resolves middleware redirect origins from the browser-facing host headers", () => {
    const directRequest = new NextRequest(
      "http://localhost:3100/integrations",
      { headers: { host: "127.0.0.1:3100" } }
    );
    expect(resolveRequestOrigin(directRequest)).toBe("http://127.0.0.1:3100");

    const proxiedRequest = new NextRequest(
      "http://localhost:3000/integrations",
      {
        headers: {
          host: "internal:3000",
          "x-forwarded-host": "in-net-calendar.vercel.app, proxy.internal",
          "x-forwarded-proto": "https, http",
        },
      }
    );
    expect(resolveRequestOrigin(proxiedRequest)).toBe(
      "https://in-net-calendar.vercel.app"
    );

    const fallbackRequest = new NextRequest("http://127.0.0.1:3100/docs");
    expect(resolveRequestOrigin(fallbackRequest)).toBe(
      fallbackRequest.nextUrl.origin
    );
  });
});

describe("Phase 1 — Strict Zod Validation & XSS/SSRF Input Hardening", () => {
  it("validates human login and signup schemas", () => {
    expect(
      humanLoginSchema.safeParse({
        email: "manohar@example.com",
        password: "password123",
      }).success
    ).toBe(true);

    expect(
      humanSignupSchema.safeParse({
        email: "manohar@example.com",
        password: "password123",
        confirmPassword: "mismatch",
        acceptTerms: true,
      }).success
    ).toBe(false);

    expect(
      humanSignupSchema.safeParse({
        email: "manohar@example.com",
        password: "password123",
        confirmPassword: "password123",
        acceptTerms: false,
      }).success
    ).toBe(false);

    expect(
      humanSignupSchema.safeParse({
        email: "manohar@example.com",
        password: "password123",
        confirmPassword: "password123",
        acceptTerms: true,
      }).success
    ).toBe(true);

    expect(
      forgotPasswordSchema.safeParse({ email: "not-an-email" }).success
    ).toBe(false);

    expect(
      resetPasswordSchema.safeParse({
        password: "newpassword123",
        confirmPassword: "newpassword123",
      }).success
    ).toBe(true);
  });

  it("validates timezones, blocks control chars, and restricts avatar URLs to HTTPS", () => {
    expect(isValidTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus_Mons")).toBe(false);

    expect(isSafeHttpsUrl("https://lh3.googleusercontent.com/avatar.png")).toBe(
      true
    );
    expect(isSafeHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpsUrl("http://insecure.example.com/a.png")).toBe(false);
    expect(isSafeHttpsUrl("data:text/html,<script>alert(1)</script>")).toBe(
      false
    );

    expect(
      profileOnboardingSchema.safeParse({
        name: "Manohar",
        timezone: "Asia/Kolkata",
      }).success
    ).toBe(true);

    // Rejects unexpected extra fields (.strict())
    expect(
      profileOnboardingSchema.safeParse({
        name: "Manohar",
        timezone: "Asia/Kolkata",
        onboarded_at: "1999-01-01",
      }).success
    ).toBe(false);

    expect(
      profileUpdateSchema.safeParse({
        name: "Manohar\x00",
        timezone: "Asia/Kolkata",
      }).success
    ).toBe(false);
  });

  it("validates settings updates strictly and rejects empty or polluted payloads", () => {
    expect(settingsUpdateSchema.safeParse({}).success).toBe(false);
    expect(
      settingsUpdateSchema.safeParse({
        theme: "dark",
        week_start: "monday",
        time_format: "12h",
        reduced_motion: true,
      }).success
    ).toBe(true);

    expect(
      settingsUpdateSchema.safeParse({
        theme: "dark",
        user_id: "00000000-0000-0000-0000-000000000000",
      }).success
    ).toBe(false);

    expect(
      settingsUpdateSchema.safeParse({
        accent_color: "indigo",
      }).success
    ).toBe(false);
  });
});

describe("Phase 1 — CSRF, Payload Size & Rate Limit Request Guards", () => {
  it("blocks cross-site, mismatched origin, and non-JSON mutation requests", () => {
    const nonJson = new Request("http://localhost:3000/api/profile", {
      method: "POST",
      headers: {
        "content-type": "text/plain",
        origin: "http://localhost:3000",
      },
      body: '{"name":"Test"}',
    });
    const r1 = verifySameOriginMutation(nonJson);
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.response.status).toBe(415);

    const crossSite = new Request("http://localhost:3000/api/profile", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "cross-site",
        origin: "http://localhost:3000",
      },
    });
    const r2 = verifySameOriginMutation(crossSite);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.response.status).toBe(403);

    const badOrigin = new Request("http://localhost:3000/api/profile", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        origin: "https://attacker.example",
      },
    });
    const r3 = verifySameOriginMutation(badOrigin);
    expect(r3.ok).toBe(false);
    if (!r3.ok) expect(r3.response.status).toBe(403);

    const sameOrigin = new Request("http://localhost:3000/api/profile", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "same-origin",
        origin: "http://localhost:3000",
      },
    });
    expect(verifySameOriginMutation(sameOrigin).ok).toBe(true);
  });

  it("rejects oversized JSON payloads", async () => {
    const oversized = new Request("http://localhost:3000/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ theme: "x".repeat(20_000) }),
    });
    const result = await parseJsonBodyWithLimit(oversized, 1024);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(413);
  });

  it("enforces sliding-window rate limits per key", () => {
    resetRateLimitBucketsForTest();
    expect(checkSlidingWindowRateLimit("user:1", 2, 60_000, 1000).allowed).toBe(
      true
    );
    expect(checkSlidingWindowRateLimit("user:1", 2, 60_000, 2000).allowed).toBe(
      true
    );
    const blocked = checkSlidingWindowRateLimit("user:1", 2, 60_000, 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    // Separate key remains unaffected
    expect(checkSlidingWindowRateLimit("user:2", 2, 60_000, 3000).allowed).toBe(
      true
    );
  });
});

describe("Phase 1 — Timezone & Calendar Accuracy", () => {
  it("converts UTC instants accurately across timezones and week starts", () => {
    // 2026-12-13T20:00:00Z is 2026-12-14 01:30 AM in Asia/Kolkata (+05:30)
    const utcInstant = new Date("2026-12-13T20:00:00.000Z");

    expect(getDateKeyInTimezone(utcInstant, "UTC")).toBe("2026-12-13");
    expect(getDateKeyInTimezone(utcInstant, "Asia/Kolkata")).toBe("2026-12-14");
    expect(formatClockInTimezone(utcInstant, "Asia/Kolkata", "24h")).toBe(
      "01:30:00"
    );
    expect(formatClockInTimezone(utcInstant, "Asia/Kolkata", "12h")).toBe(
      "1:30:00 AM"
    );
    expect(getGreetingInTimezone(utcInstant, "Asia/Kolkata")).toBe(
      "Good morning"
    );
    expect(getGreetingForHour(14)).toBe("Good afternoon");
    expect(getGreetingForHour(19)).toBe("Good evening");

    const anchor = parseMonthAnchorInTimezone(
      utcInstant.toISOString(),
      "Asia/Kolkata"
    );
    const mondayGrid = getMiniCalendarDays(anchor, "monday");
    const sundayGrid = getMiniCalendarDays(anchor, "sunday");

    expect(mondayGrid.length % 7).toBe(0);
    expect(sundayGrid.length % 7).toBe(0);
    // Dec 1, 2026 is Tuesday -> Monday-start grid begins on Nov 30, 2026
    expect(getCalendarDayKey(mondayGrid[0]!)).toBe("2026-11-30");
    // Sunday-start grid begins on Nov 29, 2026
    expect(getCalendarDayKey(sundayGrid[0]!)).toBe("2026-11-29");
  });
});

describe("Phase 1 — Spline 3D Capability Guards", () => {
  it("exposes Part 0.1 scene URLs and uses the lightweight WebGL viewer build", () => {
    expect(SPLINE_SCENES.loginBackground).toContain("vW6HMk6aCDcbffeC");
    expect(SPLINE_SCENES.dashboardRobot).toContain("UBdbp2TcxT13JhTe");
    expect(SPLINE_VIEWER_SCRIPT_SRC).toContain("spline-viewer.webgl.js");
    expect(SPLINE_VIEWER_SCRIPT_SRC).not.toMatch(/\/build\/spline-viewer\.js$/);
  });

  it("enables 3D on desktop and mobile while honoring reduced-motion, user preference, and Data Saver", () => {
    expect(
      shouldEnableSpline({
        viewportWidth: 1440,
        prefersReducedMotion: false,
        userReducedMotion: false,
        saveData: false,
      })
    ).toBe(true);

    // Mobile viewports now get the 3D scene too, with resolution capped below.
    expect(
      shouldEnableSpline({
        viewportWidth: 390,
        prefersReducedMotion: false,
        userReducedMotion: false,
        saveData: false,
      })
    ).toBe(true);
    expect(
      shouldEnableSpline({
        viewportWidth: 320,
        prefersReducedMotion: false,
        userReducedMotion: false,
      })
    ).toBe(true);

    expect(
      shouldEnableSpline({
        viewportWidth: 390,
        prefersReducedMotion: true,
        userReducedMotion: false,
      })
    ).toBe(false);

    expect(
      shouldEnableSpline({
        viewportWidth: 1440,
        prefersReducedMotion: false,
        userReducedMotion: true,
      })
    ).toBe(false);

    expect(
      shouldEnableSpline({
        viewportWidth: 390,
        prefersReducedMotion: false,
        userReducedMotion: false,
        saveData: true,
      })
    ).toBe(false);

    expect(
      shouldEnableSpline({
        viewportWidth: 0,
        prefersReducedMotion: false,
        userReducedMotion: false,
      })
    ).toBe(false);
  });

  it("caps render pixel ratio for high-DPI phones and desktop displays", () => {
    expect(
      getSplineRenderScale({ viewportWidth: 390, devicePixelRatio: 3 })
    ).toBeCloseTo(SPLINE_MOBILE_MAX_PIXEL_RATIO / 3);
    expect(
      getSplineRenderScale({ viewportWidth: 390, devicePixelRatio: 2 })
    ).toBeCloseTo(SPLINE_MOBILE_MAX_PIXEL_RATIO / 2);
    expect(
      getSplineRenderScale({
        viewportWidth: 390,
        devicePixelRatio: SPLINE_MOBILE_MAX_PIXEL_RATIO,
      })
    ).toBe(1);
    expect(
      getSplineRenderScale({ viewportWidth: 390, devicePixelRatio: 1 })
    ).toBe(1);
    expect(
      getSplineRenderScale({ viewportWidth: 1440, devicePixelRatio: 2 })
    ).toBe(1);
    expect(
      getSplineRenderScale({ viewportWidth: 1440, devicePixelRatio: 3 })
    ).toBeCloseTo(SPLINE_DESKTOP_MAX_PIXEL_RATIO / 3);
    expect(
      getSplineRenderScale({ viewportWidth: 1440, devicePixelRatio: Number.NaN })
    ).toBe(1);
  });
});

describe("Phase 1 — Supabase Environment Key Compatibility", () => {
  it("accepts NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY as well as NEXT_PUBLIC_SUPABASE_ANON_KEY", () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevPub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const prevAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    try {
      process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
      expect(isSupabaseConfigured()).toBe(true);

      delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "eyJ_test_anon";
      expect(isSupabaseConfigured()).toBe(true);

      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY =
        "your-supabase-publishable-key";
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      expect(isSupabaseConfigured()).toBe(false);
    } finally {
      process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevPub;
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevAnon;
    }
  });

  it("builds proxy-safe auth redirect URLs for Vercel and rejects spoofed forwarded hosts", () => {
    const vercelReq = new Request("http://internal.local/auth/callback", {
      headers: {
        "x-forwarded-host": "in-net-calendar.vercel.app",
        "x-forwarded-proto": "https",
      },
    });
    expect(buildAuthRedirectUrl(vercelReq, "/dashboard")).toBe(
      "https://in-net-calendar.vercel.app/dashboard"
    );

    const maliciousHostReq = new Request("https://app.example.com/auth/callback", {
      headers: {
        "x-forwarded-host": "evil.com/phish@legit.com",
        "x-forwarded-proto": "https",
      },
    });
    expect(buildAuthRedirectUrl(maliciousHostReq, "/dashboard")).toBe(
      "https://app.example.com/dashboard"
    );
  });
});

describe("Phase 1 — Friendly Auth Error Messages", () => {
  it("maps common Supabase auth errors to actionable messages", () => {
    expect(describeAuthError({ message: "Invalid login credentials" }).message).toMatch(
      /Invalid email or password/
    );
    expect(
      describeAuthError({ code: "email_not_confirmed", message: "Email not confirmed" })
    ).toEqual({
      message: expect.stringMatching(/not confirmed/i),
      emailUnconfirmed: true,
    });
    expect(
      describeAuthError({
        code: "over_email_send_rate_limit",
        message: "email rate limit exceeded",
      }).message
    ).toMatch(/Too many email requests/);
    expect(
      describeAuthError({
        code: "user_already_exists",
        message: "User already registered",
      }).message
    ).toMatch(/already exists/);
    expect(
      describeAuthError({ message: "Failed to fetch" }).message
    ).toMatch(/Unable to reach the authentication service/);
    expect(
      describeAuthError({ message: "Auth session missing!" }).message
    ).toMatch(/expired/i);
  });
});

import { expect, test } from "@playwright/test";

test.describe("IN NET Calendar — Security, Performance & Phase 1 E2E", () => {
  test("exposes healthy /api/health endpoint with no-store caching", async ({
    request,
  }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    expect(res.headers()["cache-control"]).toContain("no-store");
    const body = (await res.json()) as {
      ok: boolean;
      service: string;
      supabaseConfigured: boolean;
    };
    expect(body.ok).toBe(true);
    expect(body.service).toBe("in-net-calendar");
    expect(body.supabaseConfigured).toBe(true);
  });

  test("serves strict security headers and strips framework fingerprint", async ({
    request,
  }) => {
    const res = await request.get("/login");
    expect(res.status()).toBe(200);

    const headers = res.headers();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["cross-origin-opener-policy"]).toBe(
      "same-origin-allow-popups"
    );
    expect(headers["x-dns-prefetch-control"]).toBe("off");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["permissions-policy"]).toContain("microphone=()");
    expect(headers["x-powered-by"]).toBeUndefined();

    const csp = headers["content-security-policy"] ?? "";
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("https://cdn.spline.design");
  });

  test("protects private routes and blocks unauthenticated API mutations", async ({
    request,
  }) => {
    for (const protectedRoute of ["/dashboard", "/settings", "/onboarding"]) {
      const res = await request.get(protectedRoute, { maxRedirects: 0 });
      expect([302, 303, 307, 308]).toContain(res.status());
      const location = res.headers()["location"] ?? "";
      expect(location).toContain("/login");
    }

    const postRes = await request.post("/api/profile", {
      headers: { "content-type": "text/plain" },
      data: '{"name":"attacker"}',
    });
    expect(postRes.status()).toBe(415);

    const crossSiteRes = await request.patch("/api/settings", {
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "cross-site",
      },
      data: { theme: "dark" },
    });
    expect(crossSiteRes.status()).toBe(403);

    const patchRes = await request.patch("/api/settings", {
      headers: { "content-type": "application/json" },
      data: { theme: "dark" },
    });
    expect(patchRes.status()).toBe(401);
  });

  test("renders login smoothly with zero console/page errors, mounts 3D on desktop, and routes Agent tabs", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    const failedServerResponses: string[] = [];

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("response", (res) => {
      if (res.url().startsWith("http://127.0.0.1:3100") && res.status() >= 500) {
        failedServerResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("heading", { name: "IN NET Calendar" })
    ).toBeVisible();
    await expect(page.getByText("powered by IN NET CREATIONS")).toBeVisible();
    await expect(
      page.getByText("Supabase credentials needed")
    ).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Human Login" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Agent Login" })).toBeVisible();

    // Measure Navigation Timing
    const perfTiming = await page.evaluate(() => {
      const nav = performance.getEntriesByType(
        "navigation"
      )[0] as PerformanceNavigationTiming | undefined;
      if (!nav) return null;
      return {
        domContentLoadedMs: Math.round(
          nav.domContentLoadedEventEnd - nav.startTime
        ),
        responseEndMs: Math.round(nav.responseEnd - nav.startTime),
      };
    });
    expect(perfTiming).not.toBeNull();
    expect(perfTiming!.domContentLoadedMs).toBeLessThan(5000);

    // Verify lazy <spline-viewer> attaches cleanly on desktop (allows CDN download of 3.5MB viewer)
    const splineEl = page.locator("spline-viewer");
    await expect(splineEl).toHaveCount(1, { timeout: 25_000 });
    await expect(splineEl).toHaveAttribute(
      "url",
      "https://prod.spline.design/vW6HMk6aCDcbffeC/scene.splinecode"
    );

    // Wait up to 15s for Spline load-complete or confirm form stays usable either way
    await page.getByRole("link", { name: "Agent Login" }).click();
    await expect(page).toHaveURL(/\/login\/agent$/);
    await expect(
      page.getByRole("heading", { name: "Agent Authentication" })
    ).toBeVisible();

    await page.getByRole("link", { name: /Create Agent Account/i }).click();
    await expect(page).toHaveURL(/\/login\/agent\/register$/);
    await page.getByRole("button", { name: /Register Agent Identity/i }).click();
    await expect(page.getByText(/Phase 1 UI shell active/i)).toBeVisible();

    await page.getByRole("link", { name: /Back to agent options/i }).click();
    await page.getByRole("link", { name: /I have an access link/i }).click();
    await expect(page).toHaveURL(/\/login\/agent\/redeem$/);
    await page.getByRole("button", { name: /Redeem Access Link/i }).click();
    await expect(page.getByText(/Phase 1 UI shell active/i)).toBeVisible();

    // Forgot password route check
    await page.getByRole("link", { name: "Human Login" }).click();
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);

    expect(failedServerResponses).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("skips 3D Spline on reduced-motion and mobile viewports with zero horizontal overflow", async ({
    page,
  }) => {
    // 1. Reduced motion on desktop -> zero <spline-viewer>
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/login", { waitUntil: "networkidle" });
    await expect(page.locator("spline-viewer")).toHaveCount(0);

    // 2. Mobile viewport with normal motion -> zero <spline-viewer> & no overflow
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/login", { waitUntil: "networkidle" });
    await expect(page.locator("spline-viewer")).toHaveCount(0);

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});

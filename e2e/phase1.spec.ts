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
    for (const protectedRoute of [
      "/dashboard",
      "/today",
      "/tasks",
      "/calendar",
      "/search",
      "/analytics",
      "/trash",
      "/settings",
      "/onboarding",
    ]) {
      const res = await request.get(protectedRoute, { maxRedirects: 0 });
      expect([302, 303, 307, 308]).toContain(res.status());
      const location = res.headers()["location"] ?? "";
      expect(location).toContain("/login");
    }

    // Public REST API v1 and Remote MCP guard unauthenticated callers with 401
    const v1Res = await request.get("/api/v1/tasks");
    expect(v1Res.status()).toBe(401);

    const mcpRes = await request.post("/api/mcp", {
      headers: { "content-type": "application/json" },
      data: { jsonrpc: "2.0", id: 1, method: "tools/list" },
    });
    expect(mcpRes.status()).toBe(401);

    // OpenAPI spec & PWA manifest serve cleanly
    const openapiRes = await request.get("/api/v1/openapi.json");
    expect(openapiRes.status()).toBe(200);
    const spec = (await openapiRes.json()) as { openapi: string };
    expect(spec.openapi).toBe("3.1.0");

    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);

    const swRes = await request.get("/sw.js", { maxRedirects: 0 });
    expect(swRes.status()).toBe(200);
    expect(swRes.headers()["content-type"]).toContain("javascript");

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

    // Verify lazy <spline-viewer> attaches cleanly on desktop in fixed non-draggable mode
    const splineEl = page.locator("spline-viewer");
    await expect(splineEl).toHaveCount(1, { timeout: 25_000 });
    await expect(splineEl).toHaveAttribute(
      "url",
      "https://prod.spline.design/vW6HMk6aCDcbffeC/scene.splinecode"
    );
    await expect(splineEl).toHaveAttribute("events-target", "local");
    const splinePointer = await splineEl.evaluate(
      (el) => getComputedStyle(el).pointerEvents
    );
    expect(splinePointer).toBe("none");

    // Wait up to 15s for Spline load-complete or confirm form stays usable either way
    await page.getByRole("link", { name: "Agent Login" }).click();
    await expect(page).toHaveURL(/\/login\/agent$/);
    await expect(
      page.getByRole("heading", { name: "Agent Authentication" })
    ).toBeVisible();

    await page.getByRole("link", { name: /Create Agent Account/i }).click();
    await expect(page).toHaveURL(/\/login\/agent\/register$/);
    await expect(
      page.getByRole("button", { name: /Register Unlinked Agent Identity/i })
    ).toBeVisible();

    await page.getByRole("link", { name: /Back to agent options/i }).click();
    await page.getByRole("link", { name: /I have an access link/i }).click();
    await expect(page).toHaveURL(/\/login\/agent\/redeem$/);
    await expect(
      page.getByRole("button", { name: /Redeem One-Time Access Link/i })
    ).toBeVisible();

    // Public API docs page check
    await page.goto("/docs", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: /Developer & Agent API/i })
    ).toBeVisible();

    // Forgot password route check
    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await page.getByRole("link", { name: "Human Login" }).click();
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);

    expect(failedServerResponses).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("skips 3D Spline on reduced-motion, mounts and loads it on mobile, and avoids horizontal overflow", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    // 1. Reduced motion on desktop -> zero <spline-viewer>
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/login", { waitUntil: "networkidle" });
    await expect(page.locator("spline-viewer")).toHaveCount(0);
    await expect(
      page.locator("[data-spline-status]")
    ).toHaveAttribute("data-spline-status", "idle");

    // 2. Mobile viewport with normal motion -> 3D loads and stays non-interactive
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/login", { waitUntil: "domcontentloaded" });

    const mobileViewer = page.locator("spline-viewer");
    await expect(mobileViewer).toHaveCount(1, { timeout: 25_000 });
    await expect(mobileViewer).toHaveAttribute(
      "url",
      "https://prod.spline.design/vW6HMk6aCDcbffeC/scene.splinecode"
    );
    await expect(mobileViewer).toHaveAttribute("events-target", "local");
    const mobilePointer = await mobileViewer.evaluate(
      (el) => getComputedStyle(el).pointerEvents
    );
    expect(mobilePointer).toBe("none");

    await expect(
      page.locator("[data-spline-status]")
    ).toHaveAttribute("data-spline-status", "loaded", { timeout: 25_000 });
    await expect(page.locator("#signin-email")).toBeVisible();

    // WebGL watermark overlay pass must be disabled (badge hidden on canvas)
    const watermarkPassEnabled = await mobileViewer.evaluate((el) => {
      const viewer = el as HTMLElement & {
        _spline?: {
          _renderer?: { pipeline?: { logoOverlayPass?: { enabled?: boolean } } };
        };
      };
      return Boolean(
        viewer._spline?._renderer?.pipeline?.logoOverlayPass?.enabled
      );
    });
    expect(watermarkPassEnabled).toBe(false);

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("serves public CMS routes cleanly, returns 404 for /admin, and guards v1 global endpoints", async ({
    request,
    page,
  }) => {
    const adminRes = await request.get("/admin");
    expect(adminRes.status()).toBe(404);

    for (const apiPath of [
      "/api/v1/global-events",
      "/api/v1/countries",
      "/api/v1/regions",
      "/api/v1/recommendations",
      "/api/v1/calendars",
      "/api/v1/free-busy",
    ]) {
      const res = await request.get(apiPath);
      expect(res.status()).toBe(401);
    }

    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapText = await sitemapRes.text();
    expect(sitemapText).toContain("<urlset");
    expect(sitemapText).not.toContain("innet-hq-portal");

    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText.toLowerCase()).toContain("user-agent");
    expect(robotsText).not.toContain("innet-hq-portal");

    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    const serverErrors: string[] = [];

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.url().startsWith("http://127.0.0.1:3100") && res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    for (const publicPath of ["/", "/blog", "/faq", "/contact"]) {
      await page.goto(publicPath, { waitUntil: "domcontentloaded" });
      await expect(page.locator("body")).toBeVisible();
    }

    expect(serverErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});

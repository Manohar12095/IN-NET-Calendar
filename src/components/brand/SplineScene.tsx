"use client";

import { useEffect, useRef, useState } from "react";
import {
  SPLINE_PRECONNECT_ORIGINS,
  SPLINE_VIEWER_SCRIPT_SRC,
  getSplineRenderScale,
  shouldEnableSpline,
} from "@/lib/brand/spline-scenes";
import { cn } from "@/lib/utils";

const LOAD_TIMEOUT_MS = 20000;

let scriptLoadPromise: Promise<void> | null = null;

interface SplineViewerElement extends HTMLElement {
  hint?: boolean;
  _spline?: {
    _renderer?: {
      pipeline?: {
        setWatermark?: (texture: null) => void;
      };
    };
    requestRender?: () => void;
  };
}

/**
 * Viewer 2.0.53 draws its "Built with Spline" badge as a WebGL overlay pass,
 * so the shadow-DOM `#logo` CSS override alone can't hide it. Clearing the
 * pipeline watermark removes the badge and skips the extra fullscreen pass.
 */
function suppressWebglWatermark(viewerEl: SplineViewerElement): void {
  try {
    const pipeline = viewerEl._spline?._renderer?.pipeline;
    if (typeof pipeline?.setWatermark === "function") {
      pipeline.setWatermark(null);
      viewerEl._spline?.requestRender?.();
    }
  } catch {
    // Best-effort cosmetic override; never let it break 3D rendering.
  }
}

function ensurePreconnect(href: string): void {
  if (document.querySelector(`link[rel="preconnect"][href="${href}"]`)) return;
  if (!document.querySelector(`link[rel="dns-prefetch"][href="${href}"]`)) {
    const dnsPrefetch = document.createElement("link");
    dnsPrefetch.rel = "dns-prefetch";
    dnsPrefetch.href = href;
    document.head.appendChild(dnsPrefetch);
  }
  const link = document.createElement("link");
  link.rel = "preconnect";
  link.href = href;
  link.crossOrigin = "anonymous";
  document.head.appendChild(link);
}

/**
 * Warm the scene download in parallel with the viewer module. The viewer's
 * fetch reuses this preloaded CORS response, removing the second network
 * round-trip on first visit.
 */
function ensureScenePreload(sceneUrl: string): void {
  if (
    document.querySelector(
      `link[rel="preload"][as="fetch"][href="${sceneUrl}"]`
    )
  ) {
    return;
  }
  const link = document.createElement("link");
  link.rel = "preload";
  link.as = "fetch";
  link.href = sceneUrl;
  link.crossOrigin = "anonymous";
  link.setAttribute("fetchpriority", "low");
  document.head.appendChild(link);
}

function ensureSplineViewerScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }
  for (const origin of SPLINE_PRECONNECT_ORIGINS) {
    ensurePreconnect(origin);
  }
  if (window.customElements?.get("spline-viewer")) {
    return Promise.resolve();
  }
  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise<void>((resolve, reject) => {
    const finishWhenDefined = (): void => {
      if (window.customElements?.whenDefined) {
        window.customElements
          .whenDefined("spline-viewer")
          .then(() => resolve())
          .catch((err) => {
            scriptLoadPromise = null;
            reject(err);
          });
        return;
      }
      resolve();
    };

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${SPLINE_VIEWER_SCRIPT_SRC}"]`
    );
    if (existing) {
      if (window.customElements?.get("spline-viewer")) {
        resolve();
        return;
      }
      existing.addEventListener("load", finishWhenDefined, { once: true });
      existing.addEventListener(
        "error",
        () => {
          scriptLoadPromise = null;
          reject(new Error("Spline viewer script failed to load"));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.type = "module";
    script.crossOrigin = "anonymous";
    script.src = SPLINE_VIEWER_SCRIPT_SRC;
    script.async = true;
    script.onload = finishWhenDefined;
    script.onerror = () => {
      scriptLoadPromise = null;
      reject(new Error("Failed to load Spline viewer script"));
    };
    document.head.appendChild(script);
  });

  return scriptLoadPromise;
}

interface NavigatorWithConnection extends Navigator {
  connection?: {
    saveData?: boolean;
  };
}

function isSaveDataEnabled(): boolean {
  if (typeof navigator === "undefined") return false;
  return Boolean((navigator as NavigatorWithConnection).connection?.saveData);
}

interface SplineSceneProps {
  sceneUrl: string;
  className?: string;
  forceReducedMotion?: boolean;
  ariaLabel?: string;
  eventsTarget?: "global" | "local";
  interactive?: boolean;
  showFallbackGradient?: boolean;
  showBrandOverlay?: boolean;
  onStatusChange?: (status: "idle" | "loading" | "loaded" | "error") => void;
}

const HIDDEN_LOGO_CSS =
  "#logo, a#logo, a[href*='spline.design'], [part='logo'] { display: none !important; opacity: 0 !important; visibility: hidden !important; pointer-events: none !important; width: 0 !important; height: 0 !important; }";
const NON_INTERACTIVE_CSS =
  ":host, canvas, #container { pointer-events: none !important; touch-action: none !important; user-select: none !important; }";

function applyViewerOverrides(
  viewerEl: SplineViewerElement,
  interactive: boolean
): void {
  const sr = viewerEl.shadowRoot;
  if (!sr) return;

  if (!sr.querySelector("#innet-spline-override")) {
    const style = document.createElement("style");
    style.id = "innet-spline-override";
    style.textContent = interactive
      ? HIDDEN_LOGO_CSS
      : `${HIDDEN_LOGO_CSS}\n${NON_INTERACTIVE_CSS}`;
    sr.appendChild(style);
  }

  const logo = sr.querySelector<HTMLElement>(
    "#logo, a[href*='spline.design'], [part='logo']"
  );
  if (logo) {
    // Keep #logo in DOM so @splinetool/viewer's internal style updates do not throw on null.
    if (logo.style.getPropertyValue("display") !== "none") {
      logo.style.setProperty("display", "none", "important");
    }
    if (logo.style.getPropertyValue("opacity") !== "0") {
      logo.style.setProperty("opacity", "0", "important");
    }
    if (logo.style.getPropertyValue("visibility") !== "hidden") {
      logo.style.setProperty("visibility", "hidden", "important");
    }
    if (logo.style.getPropertyValue("pointer-events") !== "none") {
      logo.style.setProperty("pointer-events", "none", "important");
    }
    if (logo.getAttribute("aria-hidden") !== "true") {
      logo.setAttribute("aria-hidden", "true");
    }
  }
}

export function SplineScene({
  sceneUrl,
  className,
  forceReducedMotion = false,
  ariaLabel = "Interactive 3D scene",
  eventsTarget = "global",
  interactive = false,
  showFallbackGradient = true,
  showBrandOverlay = false,
  onStatusChange,
}: SplineSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onStatusChangeRef = useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;

  const [eligible, setEligible] = useState(false);
  const [renderScale, setRenderScale] = useState(1);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const updateEligibility = (): void => {
      const viewportWidth = window.innerWidth;
      setEligible(
        shouldEnableSpline({
          viewportWidth,
          prefersReducedMotion: motionQuery.matches,
          userReducedMotion: forceReducedMotion,
          saveData: isSaveDataEnabled(),
        })
      );
      setRenderScale(
        getSplineRenderScale({
          viewportWidth,
          devicePixelRatio: window.devicePixelRatio || 1,
        })
      );
    };

    updateEligibility();
    motionQuery.addEventListener("change", updateEligibility);
    window.addEventListener("resize", updateEligibility);
    window.visualViewport?.addEventListener("resize", updateEligibility);

    return () => {
      motionQuery.removeEventListener("change", updateEligibility);
      window.removeEventListener("resize", updateEligibility);
      window.visualViewport?.removeEventListener("resize", updateEligibility);
    };
  }, [forceReducedMotion]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !eligible) {
      if (container) container.innerHTML = "";
      setLoaded(false);
      onStatusChangeRef.current?.("idle");
      return;
    }

    for (const origin of SPLINE_PRECONNECT_ORIGINS) {
      ensurePreconnect(origin);
    }
    ensureScenePreload(sceneUrl);

    let cancelled = false;
    let isLoaded = false;
    let timeoutId: number | null = null;
    let viewerEl: SplineViewerElement | null = null;
    let shadowRoot: ShadowRoot | null = null;
    let shadowObserver: MutationObserver | null = null;
    let handleLoaded: (() => void) | null = null;
    let handleLoadStart: (() => void) | null = null;

    const markFailed = (): void => {
      if (cancelled) return;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      setFailed(true);
      setLoaded(false);
      onStatusChangeRef.current?.("error");
    };

    const mountViewer = async (): Promise<void> => {
      try {
        onStatusChangeRef.current?.("loading");
        await ensureSplineViewerScript();
        if (cancelled || !containerRef.current) return;

        // Wait until layout gives the host container non-zero bounds so
        // WebGL never creates a 0x0 depthBuffer swapchain texture.
        await new Promise<void>((resolve) => {
          const checkBounds = (): void => {
            if (cancelled) {
              resolve();
              return;
            }
            const target = containerRef.current;
            if (target && target.clientWidth > 0 && target.clientHeight > 0) {
              resolve();
              return;
            }
            window.requestAnimationFrame(checkBounds);
          };
          window.requestAnimationFrame(checkBounds);
        });
        if (cancelled || !containerRef.current) return;

        handleLoaded = (): void => {
          if (cancelled || isLoaded) return;
          isLoaded = true;
          if (timeoutId !== null) window.clearTimeout(timeoutId);
          if (viewerEl) {
            applyViewerOverrides(viewerEl, interactive);
            suppressWebglWatermark(viewerEl);
          }
          setLoaded(true);
          setFailed(false);
          onStatusChangeRef.current?.("loaded");
        };

        viewerEl = document.createElement("spline-viewer") as SplineViewerElement;
        viewerEl.setAttribute("url", sceneUrl);
        viewerEl.setAttribute("loading", "eager");
        viewerEl.setAttribute("loading-anim-type", "none");
        viewerEl.setAttribute("renderer", "webgl");
        viewerEl.setAttribute(
          "events-target",
          interactive ? eventsTarget : "local"
        );
        viewerEl.setAttribute("aria-label", ariaLabel);
        viewerEl.hint = false;
        viewerEl.style.position = "absolute";
        viewerEl.style.inset = "0";
        viewerEl.style.width = "100%";
        viewerEl.style.height = "100%";
        viewerEl.style.display = "block";
        viewerEl.style.background = "transparent";
        if (!interactive) {
          viewerEl.style.pointerEvents = "none";
          viewerEl.style.touchAction = "none";
          viewerEl.style.userSelect = "none";
        }

        handleLoadStart = (): void => {
          if (viewerEl) applyViewerOverrides(viewerEl, interactive);
        };

        // @splinetool/viewer dispatches "load-complete" on the host element
        // and a non-composed "splineerror" inside its shadow root.
        viewerEl.addEventListener("load-complete", handleLoaded);
        viewerEl.addEventListener("load-start", handleLoadStart);
        viewerEl.addEventListener("splineerror", markFailed);
        viewerEl.addEventListener("error", markFailed);

        timeoutId = window.setTimeout(() => {
          if (!cancelled && !isLoaded) {
            markFailed();
          }
        }, LOAD_TIMEOUT_MS);

        containerRef.current.innerHTML = "";
        containerRef.current.appendChild(viewerEl);
        applyViewerOverrides(viewerEl, interactive);

        shadowRoot = viewerEl.shadowRoot;
        if (shadowRoot) {
          shadowRoot.addEventListener("splineerror", markFailed);
          shadowObserver = new MutationObserver(() => {
            if (viewerEl) applyViewerOverrides(viewerEl, interactive);
          });
          shadowObserver.observe(shadowRoot, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["style"],
          });
        }
      } catch {
        if (!cancelled) {
          setFailed(true);
          setLoaded(false);
          onStatusChangeRef.current?.("error");
        }
      }
    };

    const idleHandle =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(() => void mountViewer(), {
            timeout: 250,
          })
        : window.setTimeout(() => void mountViewer(), 50);

    return () => {
      cancelled = true;
      if (
        typeof window.cancelIdleCallback === "function" &&
        typeof idleHandle === "number"
      ) {
        window.cancelIdleCallback(idleHandle);
      } else {
        window.clearTimeout(idleHandle);
      }
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      shadowObserver?.disconnect();
      shadowRoot?.removeEventListener("splineerror", markFailed);
      if (handleLoaded) {
        viewerEl?.removeEventListener("load-complete", handleLoaded);
      }
      if (handleLoadStart) {
        viewerEl?.removeEventListener("load-start", handleLoadStart);
      }
      viewerEl?.removeEventListener("splineerror", markFailed);
      viewerEl?.removeEventListener("error", markFailed);
      viewerEl?.remove();
      if (container) container.innerHTML = "";
    };
  }, [eligible, sceneUrl, ariaLabel, eventsTarget, interactive]);

  const scaled = Math.abs(renderScale - 1) > 0.001;

  return (
    <div
      aria-hidden={!interactive}
      data-spline-eligible={eligible ? "true" : "false"}
      data-spline-scale={renderScale.toFixed(2)}
      data-spline-status={
        failed ? "error" : loaded ? "loaded" : eligible ? "loading" : "idle"
      }
      className={cn(
        "fixed-spline-host pointer-events-none absolute inset-0 overflow-hidden select-none touch-none",
        interactive ? "pointer-events-auto" : "pointer-events-none",
        className
      )}
    >
      {showFallbackGradient ? (
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.22),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(56,189,248,0.14),transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.28),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(14,165,233,0.14),transparent_55%)]" />
      ) : null}

      {eligible && !failed ? (
        <div
          className="pointer-events-none absolute top-0 left-0"
          style={{
            width: `${renderScale * 100}%`,
            height: `${renderScale * 100}%`,
            transform: scaled ? `scale(${1 / renderScale})` : undefined,
            transformOrigin: "top left",
          }}
        >
          <div
            ref={containerRef}
            className={cn(
              "pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-500",
              loaded ? "opacity-100" : "opacity-0"
            )}
          />
        </div>
      ) : null}

      {showBrandOverlay ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-2 bottom-2 z-20 flex min-h-11 min-w-44 items-center justify-center rounded-full border border-border/80 bg-background/95 px-4 py-2 text-[11px] font-medium tracking-wide text-muted-foreground shadow-lg backdrop-blur-md"
        >
          IN NET CREATIONS
        </div>
      ) : null}
    </div>
  );
}

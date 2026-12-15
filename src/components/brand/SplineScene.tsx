"use client";

import { useEffect, useRef, useState } from "react";
import {
  SPLINE_VIEWER_SCRIPT_SRC,
  shouldEnableSpline,
} from "@/lib/brand/spline-scenes";
import { cn } from "@/lib/utils";

const LOAD_TIMEOUT_MS = 25000;

let scriptLoadPromise: Promise<void> | null = null;

function ensurePreconnect(href: string): void {
  if (document.querySelector(`link[rel="preconnect"][href="${href}"]`)) return;
  const link = document.createElement("link");
  link.rel = "preconnect";
  link.href = href;
  link.crossOrigin = "anonymous";
  document.head.appendChild(link);
}

function ensureSplineViewerScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }
  ensurePreconnect("https://cdn.spline.design");
  ensurePreconnect("https://prod.spline.design");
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

function suppressSplineWatermarkAndDrag(
  viewerEl: HTMLElement,
  interactive: boolean
): void {
  const sr = viewerEl.shadowRoot;
  if (!sr) return;

  if (!sr.querySelector("#innet-spline-override")) {
    const style = document.createElement("style");
    style.id = "innet-spline-override";
    style.textContent = [
      "#logo, a#logo, a[href*='spline.design'], [part='logo'] { display: none !important; opacity: 0 !important; visibility: hidden !important; pointer-events: none !important; width: 0 !important; height: 0 !important; }",
      interactive
        ? ""
        : ":host, canvas, #container { pointer-events: none !important; touch-action: none !important; user-select: none !important; }",
    ]
      .filter(Boolean)
      .join("\n");
    sr.appendChild(style);
  }

  const logo = sr.querySelector<HTMLElement>("#logo, a[href*='spline.design']");
  if (logo) {
    // Keep #logo in DOM so @splinetool/viewer's internal style updates do not throw on null.
    logo.style.setProperty("display", "none", "important");
    logo.style.setProperty("opacity", "0", "important");
    logo.style.setProperty("visibility", "hidden", "important");
    logo.style.setProperty("pointer-events", "none", "important");
    logo.setAttribute("aria-hidden", "true");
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
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const updateEligibility = (): void => {
      setEligible(
        shouldEnableSpline({
          viewportWidth: window.innerWidth,
          prefersReducedMotion: motionQuery.matches,
          userReducedMotion: forceReducedMotion,
          saveData: isSaveDataEnabled(),
        })
      );
    };

    updateEligibility();
    motionQuery.addEventListener("change", updateEligibility);
    window.addEventListener("resize", updateEligibility);

    return () => {
      motionQuery.removeEventListener("change", updateEligibility);
      window.removeEventListener("resize", updateEligibility);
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

    let cancelled = false;
    let isLoaded = false;
    let timeoutId: number | null = null;
    let viewerEl: HTMLElement | null = null;
    let shadowObserver: MutationObserver | null = null;

    const mountViewer = async (): Promise<void> => {
      try {
        onStatusChangeRef.current?.("loading");
        await ensureSplineViewerScript();
        if (cancelled || !containerRef.current) return;

        // Wait until layout gives the host container non-zero bounds so
        // WebGPURenderer never creates a 0x0 depthBuffer swapchain texture.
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

        viewerEl = document.createElement("spline-viewer");
        viewerEl.setAttribute("url", sceneUrl);
        viewerEl.setAttribute("loading", "eager");
        viewerEl.setAttribute("loading-anim-type", "none");
        viewerEl.setAttribute(
          "events-target",
          interactive ? eventsTarget : "local"
        );
        viewerEl.setAttribute("aria-label", ariaLabel);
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

        const applyOverrides = (): void => {
          if (viewerEl) suppressSplineWatermarkAndDrag(viewerEl, interactive);
        };

        const markLoaded = (): void => {
          if (cancelled || isLoaded) return;
          isLoaded = true;
          if (timeoutId !== null) window.clearTimeout(timeoutId);
          applyOverrides();
          setLoaded(true);
          setFailed(false);
          onStatusChangeRef.current?.("loaded");
        };

        const markFailed = (): void => {
          if (cancelled) return;
          if (timeoutId !== null) window.clearTimeout(timeoutId);
          setFailed(true);
          setLoaded(false);
          onStatusChangeRef.current?.("error");
        };

        // @splinetool/viewer dispatches "load-complete" on the host element
        // and bubbling "splineerror" on its internal canvas.
        viewerEl.addEventListener("load-complete", markLoaded);
        viewerEl.addEventListener("load", markLoaded);
        viewerEl.addEventListener("splineerror", markFailed);
        viewerEl.addEventListener("error", markFailed);

        timeoutId = window.setTimeout(() => {
          if (!cancelled && !isLoaded) {
            markFailed();
          }
        }, LOAD_TIMEOUT_MS);

        containerRef.current.innerHTML = "";
        containerRef.current.appendChild(viewerEl);
        applyOverrides();

        if (viewerEl.shadowRoot) {
          shadowObserver = new MutationObserver(() => applyOverrides());
          shadowObserver.observe(viewerEl.shadowRoot, {
            childList: true,
            subtree: true,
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
        ? window.requestIdleCallback(() => void mountViewer(), { timeout: 600 })
        : window.setTimeout(() => void mountViewer(), 120);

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
      viewerEl?.remove();
      if (container) container.innerHTML = "";
    };
  }, [eligible, sceneUrl, ariaLabel, eventsTarget, interactive]);

  return (
    <div
      aria-hidden={!interactive}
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
          ref={containerRef}
          className={cn(
            "pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-700",
            loaded ? "opacity-100" : "opacity-0"
          )}
        />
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

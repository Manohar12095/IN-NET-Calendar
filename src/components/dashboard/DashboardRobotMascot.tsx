"use client";

import { memo, useEffect, useState } from "react";
import Link from "next/link";
import { Bot, Settings2, Sun, X } from "lucide-react";
import {
  SPLINE_SCENES,
  shouldEnableSpline,
} from "@/lib/brand/spline-scenes";
import { SplineScene } from "@/components/brand/SplineScene";
import { cn } from "@/lib/utils";

interface DashboardRobotMascotProps {
  userName: string;
  greeting: string;
  reducedMotion: boolean;
}

export const DashboardRobotMascot = memo(function DashboardRobotMascot({
  userName,
  greeting,
  reducedMotion,
}: DashboardRobotMascotProps) {
  const [eligible, setEligible] = useState(false);
  const [bubbleOpen, setBubbleOpen] = useState(true);
  const [sceneStatus, setSceneStatus] = useState<
    "idle" | "loading" | "loaded" | "error"
  >("idle");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const update = (): void => {
      const nav = navigator as Navigator & {
        connection?: { saveData?: boolean };
      };
      setEligible(
        shouldEnableSpline({
          viewportWidth: window.innerWidth,
          prefersReducedMotion: motionQuery.matches,
          userReducedMotion: reducedMotion,
          saveData: Boolean(nav.connection?.saveData),
        })
      );
    };

    update();
    motionQuery.addEventListener("change", update);
    window.addEventListener("resize", update);
    return () => {
      motionQuery.removeEventListener("change", update);
      window.removeEventListener("resize", update);
    };
  }, [reducedMotion]);

  if (!eligible) {
    return null;
  }

  return (
    <div
      aria-label="Dashboard assistant mascot"
      className="pointer-events-none fixed right-5 bottom-5 z-30 flex flex-col items-end gap-2.5"
    >
      {bubbleOpen ? (
        <div
          role="dialog"
          aria-label="Greeting assistant"
          className="pointer-events-auto w-64 rounded-2xl border border-border bg-card/95 p-3.5 shadow-xl backdrop-blur-md"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-foreground">
              {greeting}, {userName}!
            </p>
            <button
              type="button"
              aria-label="Close greeting bubble"
              onClick={() => setBubbleOpen(false)}
              className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Your shared human + AI planning space is ready. Quick actions expand
            with Tasks and AI Chat in Phases 2 &amp; 7.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Link
              href="/today"
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
            >
              <Sun className="h-3 w-3 text-primary" />
              Today
            </Link>
            <Link
              href="/settings"
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
            >
              <Settings2 className="h-3 w-3 text-primary" />
              Preferences
            </Link>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        aria-expanded={bubbleOpen}
        aria-label={bubbleOpen ? "Hide greeting robot" : "Show greeting robot"}
        onClick={() => setBubbleOpen((open) => !open)}
        className={cn(
          "pointer-events-auto relative h-36 w-36 overflow-hidden rounded-2xl border border-border/70 bg-card/60 shadow-lg backdrop-blur-md transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-ring cursor-pointer"
        )}
      >
        <SplineScene
          sceneUrl={SPLINE_SCENES.dashboardRobot}
          forceReducedMotion={reducedMotion}
          eventsTarget="global"
          interactive={false}
          showFallbackGradient={true}
          ariaLabel="IN NET Calendar 3D greeting robot"
          onStatusChange={setSceneStatus}
        />

        {sceneStatus !== "loaded" ? (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 text-muted-foreground">
            <Bot className="h-7 w-7 text-primary" />
            <span className="text-[10px] font-medium">
              {sceneStatus === "error" ? "Assistant" : "Loading 3D..."}
            </span>
          </div>
        ) : null}
      </button>
    </div>
  );
});

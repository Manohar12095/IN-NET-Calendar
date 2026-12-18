"use client";

import { memo, useEffect, useState } from "react";
import Link from "next/link";
import { BellPlus, Bot, Plus, Sparkles, Sun, X } from "lucide-react";
import {
  SPLINE_SCENES,
  shouldEnableSpline,
} from "@/lib/brand/spline-scenes";
import { SplineScene } from "@/components/brand/SplineScene";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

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
  const { setOmniboxOpen, openAiDrawerWithPrompt } = useUiStore();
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
      className="pointer-events-none fixed right-3 bottom-3 z-30 flex flex-col items-end gap-2.5 sm:right-5 sm:bottom-5"
    >
      {bubbleOpen ? (
        <div
          role="dialog"
          aria-label="Greeting assistant"
          className="pointer-events-auto w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-border bg-card/95 p-3.5 shadow-xl backdrop-blur-md"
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
            Ready to organize today? Pick a quick action below or press{" "}
            <kbd className="rounded bg-muted px-1 font-mono text-[10px]">Ctrl+K</kbd>.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setOmniboxOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-accent cursor-pointer"
            >
              <Plus className="h-3 w-3 text-primary" />
              Add task
            </button>
            <button
              type="button"
              onClick={() =>
                openAiDrawerWithPrompt("What is my plan for today and what should I tackle first?")
              }
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-accent cursor-pointer"
            >
              <Sparkles className="h-3 w-3 text-primary" />
              What&apos;s today?
            </button>
            <button
              type="button"
              onClick={() =>
                openAiDrawerWithPrompt("Schedule a reminder for me at ")
              }
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-accent cursor-pointer"
            >
              <BellPlus className="h-3 w-3 text-primary" />
              Set reminder
            </button>
            <Link
              href="/today"
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
            >
              <Sun className="h-3 w-3 text-primary" />
              Show overdue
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
          "pointer-events-auto relative h-28 w-28 overflow-hidden rounded-2xl border border-border/70 bg-card/60 shadow-lg backdrop-blur-md transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-ring cursor-pointer sm:h-36 sm:w-36"
        )}
      >
        <SplineScene
          sceneUrl={SPLINE_SCENES.dashboardRobot}
          forceReducedMotion={reducedMotion}
          eventsTarget="local"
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

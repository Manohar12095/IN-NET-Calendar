"use client";

import { useEffect, useState } from "react";
import { Calendar, Command, Sparkles, Sun, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const TOUR_STORAGE_KEY = "innet_onboarding_tour_done_v1";

const TOUR_STEPS = [
  {
    icon: Sun,
    title: "Today & Dynamic Urgency",
    body: "Tasks automatically escalate from Low -> Medium -> High -> Emergency as deadlines approach, and unfinished tasks carry forward smoothly each night.",
  },
  {
    icon: Calendar,
    title: "Full Calendar & Recurrence",
    body: "Switch effortlessly across Month, Week, Day, and Agenda views with RRULE repeating events, single-occurrence edits, conflict alerts, and `.ics` sync.",
  },
  {
    icon: Command,
    title: "Smart Quick-Add & Global Search (Ctrl/⌘+K)",
    body: "Type natural language like 'Submit physics lab tomorrow @5pm !high #Study' — parsed locally right in your browser for instant zero-latency capture.",
  },
  {
    icon: Sparkles,
    title: "Shared Human + AI Workspace (Ctrl/⌘+J)",
    body: "Ask your AI assistant to plan today or find free focus slots, and connect external AI agents safely via scoped Argon2id API keys & Remote MCP.",
  },
];

export function OnboardingTour() {
  const [open, setOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const forced = url.searchParams.get("tour") === "1";
      const done = window.localStorage.getItem(TOUR_STORAGE_KEY) === "1";
      if (forced || !done) {
        setOpen(forced);
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  const dismissTour = () => {
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, "1");
    } catch {
      // Ignore
    }
    setOpen(false);
  };

  if (!open) return null;

  const step = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0]!;
  const Icon = step.icon;

  return (
    <div
      role="dialog"
      aria-label="Workspace guided tour"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">
                Quick Tour · Step {stepIdx + 1} of {TOUR_STEPS.length}
              </p>
              <h2 className="text-base font-semibold">{step.title}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissTour}
            aria-label="Skip tour"
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          {step.body}
        </p>

        <div className="mt-6 flex items-center justify-between">
          <div className="flex gap-1.5">
            {TOUR_STEPS.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIdx ? "w-6 bg-foreground" : "w-1.5 bg-border"
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setStepIdx((i) => i - 1)}
              >
                Back
              </Button>
            )}
            {stepIdx < TOUR_STEPS.length - 1 ? (
              <Button
                type="button"
                size="sm"
                onClick={() => setStepIdx((i) => i + 1)}
              >
                Next
              </Button>
            ) : (
              <Button type="button" size="sm" onClick={dismissTour}>
                Start Planning
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

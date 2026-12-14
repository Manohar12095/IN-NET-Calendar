"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import {
  Calendar,
  CheckSquare,
  Command,
  LayoutDashboard,
  Loader2,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  useCategoriesQuery,
  useCreateCategoryMutation,
  useCreateTaskMutation,
} from "@/hooks/use-planning-queries";
import { parseQuickAddLocally } from "@/lib/engines/nlp-parser";
import { useUiStore } from "@/stores/ui-store";
import { UrgencyBadge } from "@/components/tasks/UrgencyBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface CommandOmniboxProps {
  timezone: string;
}

export function CommandOmnibox({ timezone }: CommandOmniboxProps) {
  const router = useRouter();
  const { omniboxOpen, setOmniboxOpen, openAiDrawerWithPrompt } = useUiStore();
  const [input, setInput] = useState("");
  const [creating, setCreating] = useState(false);

  const categoriesQuery = useCategoriesQuery();
  const createCategory = useCreateCategoryMutation();
  const createTask = useCreateTaskMutation();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOmniboxOpen(!omniboxOpen);
      } else if (e.key === "Escape" && omniboxOpen) {
        setOmniboxOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [omniboxOpen, setOmniboxOpen]);

  const parsed = useMemo(
    () => (input.trim() ? parseQuickAddLocally(input, timezone) : null),
    [input, timezone]
  );

  if (!omniboxOpen) return null;

  async function handleQuickCreate(): Promise<void> {
    if (!parsed || !parsed.title.trim()) return;
    setCreating(true);
    try {
      let categoryId: string | null = null;
      if (parsed.categoryName) {
        const existing = (categoriesQuery.data ?? []).find(
          (c) => c.name.toLowerCase() === parsed.categoryName!.toLowerCase()
        );
        if (existing) {
          categoryId = existing.id;
        } else {
          const created = await createCategory.mutateAsync({
            name: parsed.categoryName,
            color: "#6366f1",
            visible: true,
          });
          categoryId = created.category.id;
        }
      }

      await createTask.mutateAsync({
        title: parsed.title,
        due_at: parsed.dueAt,
        due_time_set: parsed.dueTimeSet,
        urgency: parsed.urgency,
        urgency_is_manual: parsed.urgencyIsManual,
        importance: parsed.urgency === "emergency" || parsed.urgency === "high",
        category_id: categoryId,
        rrule: parsed.rrule,
        status: "todo",
      });

      setInput("");
      setOmniboxOpen(false);
    } finally {
      setCreating(false);
    }
  }

  function navigateTo(href: string): void {
    setOmniboxOpen(false);
    router.push(href);
  }

  const navShortcuts = [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { label: "Today", href: "/today", icon: Sun },
    { label: "Tasks", href: "/tasks", icon: CheckSquare },
    { label: "Calendar", href: "/calendar", icon: Calendar },
    { label: "Search", href: "/search", icon: Search },
    { label: "Settings", href: "/settings", icon: Settings },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick Add & Command Palette"
      onClick={() => setOmniboxOpen(false)}
      className="fixed inset-0 z-50 flex items-start justify-center bg-background/70 px-4 pt-20 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Command className="h-4 w-4 text-primary" />
          <Input
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && parsed) {
                e.preventDefault();
                void handleQuickCreate();
              }
            }}
            placeholder='Quick add: "math assignment friday 5pm !emergency #college"'
            className="border-0 bg-transparent px-0 shadow-none focus-visible:outline-none"
          />
          <kbd className="rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">
            ESC
          </kbd>
        </div>

        {parsed ? (
          <div className="space-y-3 border-b border-border bg-muted/35 p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Live Quick-Add Preview
              </span>
              {parsed.needsLlmFallback ? (
                <button
                  type="button"
                  onClick={() => {
                    const text = input;
                    setOmniboxOpen(false);
                    openAiDrawerWithPrompt(`Create or schedule: ${text}`);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
                >
                  <Sparkles className="h-3 w-3" />
                  Let AI interpret
                </button>
              ) : null}
            </div>

            <div className="rounded-xl border border-border bg-card p-3 space-y-2">
              <p className="text-sm font-semibold text-foreground">
                {parsed.title}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <UrgencyBadge
                  urgency={parsed.urgency}
                  isManual={parsed.urgencyIsManual}
                />
                {parsed.dueAt ? (
                  <Badge variant="outline">
                    Due:{" "}
                    {formatInTimeZone(
                      new Date(parsed.dueAt),
                      timezone,
                      parsed.dueTimeSet ? "EEE MMM d, h:mm a" : "EEE MMM d"
                    )}
                  </Badge>
                ) : (
                  <Badge variant="muted">No due date</Badge>
                )}
                {parsed.categoryName ? (
                  <Badge variant="secondary">#{parsed.categoryName}</Badge>
                ) : null}
                {parsed.rrule ? (
                  <Badge variant="outline">{parsed.rrule}</Badge>
                ) : null}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                disabled={creating}
                onClick={() => void handleQuickCreate()}
              >
                {creating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    Create Task (Enter)
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : null}

        <div className="p-2">
          <p className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
            Jump to view
          </p>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
            {navShortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => navigateTo(item.href)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted cursor-pointer"
                >
                  <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setOmniboxOpen(false);
                openAiDrawerWithPrompt();
              }}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-primary hover:bg-primary/10 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI Planner Chat
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

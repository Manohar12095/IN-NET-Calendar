"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Blocks,
  Calendar,
  CalendarClock,
  CheckSquare,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { useUiStore } from "@/stores/ui-store";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface NavItem {
  key: keyof ReturnType<typeof useLanguage>["t"]["nav"];
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  phaseBadge?: string;
}

const PRIMARY_NAV: NavItem[] = [
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { key: "today", href: "/today", icon: Sun, phaseBadge: "P2" },
  { key: "tasks", href: "/tasks", icon: CheckSquare, phaseBadge: "P2" },
  { key: "calendar", href: "/calendar", icon: Calendar, phaseBadge: "P3" },
  { key: "search", href: "/search", icon: Search, phaseBadge: "P6" },
  { key: "integrations", href: "/integrations", icon: Blocks },
  { key: "analytics", href: "/analytics", icon: BarChart3, phaseBadge: "P10" },
  { key: "trash", href: "/trash", icon: Trash2, phaseBadge: "P2" },
];

export function Sidebar() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const {
    sidebarCollapsed,
    toggleSidebarCollapsed,
    mobileSidebarOpen,
    setMobileSidebarOpen,
  } = useUiStore();

  function renderNavContent(isMobileDrawer: boolean): React.ReactNode {
    const collapsed = !isMobileDrawer && sidebarCollapsed;

    return (
      <div className="flex h-full flex-col justify-between bg-card border-r border-border">
        <div>
          <div className="flex h-14 items-center justify-between border-b border-border px-3">
            <Link
              href="/dashboard"
              onClick={() => setMobileSidebarOpen(false)}
              className={cn(
                "flex items-center gap-2.5 overflow-hidden",
                collapsed && "justify-center w-full"
              )}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <CalendarClock className="h-4 w-4" />
              </div>
              {!collapsed ? (
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold tracking-tight text-foreground">
                    {t.appName}
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {t.brandLine}
                  </p>
                </div>
              ) : null}
            </Link>

            {isMobileDrawer ? (
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileSidebarOpen(false)}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                onClick={toggleSidebarCollapsed}
                className="hidden rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground lg:inline-flex"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          <nav aria-label="Primary navigation" className="space-y-1 p-2.5">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const label = t.nav[item.key];
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileSidebarOpen(false)}
                  title={collapsed ? label : undefined}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary/12 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    collapsed && "justify-center px-2"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed ? <span>{label}</span> : null}
                  </span>
                  {!collapsed && item.phaseBadge ? (
                    <Badge variant="muted" className="px-1.5 py-0 text-[10px]">
                      {item.phaseBadge}
                    </Badge>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-border p-2.5">
          <Link
            href="/settings"
            onClick={() => setMobileSidebarOpen(false)}
            title={collapsed ? t.nav.settings : undefined}
            aria-current={pathname === "/settings" ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
              pathname === "/settings"
                ? "bg-primary/12 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
              collapsed && "justify-center px-2"
            )}
          >
            <Settings className="h-4 w-4 shrink-0" />
            {!collapsed ? <span>{t.nav.settings}</span> : null}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 transition-[width] duration-200 lg:block",
          sidebarCollapsed ? "w-16" : "w-60"
        )}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileSidebarOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            aria-hidden="true"
            onClick={() => setMobileSidebarOpen(false)}
            className="fixed inset-0 bg-background/70 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] shadow-xl">
            {renderNavContent(true)}
          </aside>
        </div>
      ) : null}
    </>
  );
}

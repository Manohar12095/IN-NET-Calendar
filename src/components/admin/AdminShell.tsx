"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Archive,
  BarChart3,
  Bell,
  Calendar,
  ChevronRight,
  Database,
  ExternalLink,
  FileText,
  Globe,
  HeartPulse,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Menu,
  Palette,
  Plug,
  ScrollText,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import type { AdminSidebarItem } from "@/lib/admin/permissions";
import type { AdminRoleType } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const ICONS: Record<string, typeof LayoutDashboard> = {
  LayoutDashboard,
  FileText,
  Inbox,
  Palette,
  CalendarCog: Calendar,
  Globe,
  MapPinned: MapPin,
  BarChart3,
  SearchCheck: Search,
  Users,
  UserSearch: UserCheck,
  Activity,
  ShieldAlert: Shield,
  Plug,
  Sparkles,
  Sliders: SlidersHorizontal,
  Megaphone: Bell,
  ArchiveRestore: Archive,
  HeartPulse,
  Database,
  KeyRound,
  ScrollText,
};

const GROUP_LABELS: Record<AdminSidebarItem["group"], string> = {
  overview: "Overview",
  content: "CMS & Experience",
  calendar: "Global Calendar Engine",
  growth: "Analytics & SEO",
  users: "Users & Activity",
  system: "System & Security",
};

interface AdminShellProps {
  portalSlug: string;
  appName: string;
  globalCalendarVersion: number;
  maintenanceEnabled: boolean;
  admin: {
    loginId: string;
    displayName: string;
    role: AdminRoleType;
    mfaVerified: boolean;
  };
  sidebarItems: AdminSidebarItem[];
  children: ReactNode;
}

export function AdminShell({
  portalSlug,
  appName,
  globalCalendarVersion,
  maintenanceEnabled,
  admin,
  sidebarItems,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [navSearch, setNavSearch] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  const basePath = `/${portalSlug}`;

  const filteredItems = useMemo(() => {
    const q = navSearch.trim().toLowerCase();
    if (!q) return sidebarItems;
    return sidebarItems.filter((item) =>
      item.label.toLowerCase().includes(q)
    );
  }, [navSearch, sidebarItems]);

  const activeItem = useMemo(() => {
    return sidebarItems.find((item) => {
      const target = item.segment ? `${basePath}/${item.segment}` : basePath;
      if (!item.segment) return pathname === basePath;
      return pathname === target || pathname.startsWith(`${target}/`);
    });
  }, [basePath, pathname, sidebarItems]);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
    } finally {
      router.replace(`${basePath}/login`);
      router.refresh();
    }
  }

  const renderNav = (onNavigate?: () => void) => {
    const groups = Array.from(
      new Set(filteredItems.map((i) => i.group))
    );
    return (
      <div className="space-y-4">
        {groups.map((group) => (
          <div key={group}>
            <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              {GROUP_LABELS[group]}
            </p>
            <div className="space-y-0.5">
              {filteredItems
                .filter((item) => item.group === group)
                .map((item) => {
                  const Icon = ICONS[item.icon] ?? LayoutDashboard;
                  const href = item.segment
                    ? `${basePath}/${item.segment}`
                    : basePath;
                  const isActive = item.segment
                    ? pathname === href || pathname.startsWith(`${href}/`)
                    : pathname === basePath;
                  return (
                    <Link
                      key={item.id}
                      href={href}
                      onClick={onNavigate}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                        isActive
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "text-zinc-300 hover:bg-zinc-800/80 hover:text-white"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0 opacity-85" />
                      <span className="truncate">{item.order}. {item.label}</span>
                    </Link>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 border-r border-zinc-800 bg-zinc-900/95">
        <div className="flex h-14 items-center justify-between px-4 border-b border-zinc-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-indigo-600/20 border border-indigo-400/40 flex items-center justify-center text-indigo-400 shrink-0">
              <Lock className="h-4 w-4" />
            </div>
            <div className="truncate">
              <p className="text-xs font-semibold text-white truncate">
                {appName}
              </p>
              <p className="text-[10px] text-indigo-400 uppercase tracking-wider">
                Super Admin Control
              </p>
            </div>
          </div>
        </div>

        <div className="p-3 border-b border-zinc-800">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-2.5 top-2.5" />
            <Input
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder="Filter modules..."
              className="h-8 pl-8 text-xs bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-500"
            />
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3">{renderNav()}</nav>

        <div className="p-3 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">
              {admin.displayName}
            </p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Badge className="text-[10px] px-1.5 py-0 bg-indigo-500/20 text-indigo-300 border-indigo-500/30 uppercase">
                {admin.role}
              </Badge>
              {admin.mfaVerified ? (
                <Badge className="text-[10px] px-1.5 py-0 bg-emerald-500/15 text-emerald-300 border-emerald-500/30">
                  2FA
                </Badge>
              ) : null}
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            title="Sign out of Control Centre"
            onClick={handleLogout}
            disabled={signingOut}
            className="text-zinc-400 hover:text-white hover:bg-zinc-800 shrink-0"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-zinc-900 border-r border-zinc-800 flex flex-col h-full">
            <div className="flex h-14 items-center justify-between px-4 border-b border-zinc-800">
              <span className="text-sm font-semibold text-white">
                Control Centre
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                className="text-zinc-400"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3">
              {renderNav(() => setMobileOpen(false))}
            </nav>
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex-1 lg:pl-72 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur flex items-center justify-between px-4 sm:px-6 gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden text-zinc-300"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-1.5 text-xs text-zinc-400 truncate">
              <Link href={basePath} className="hover:text-white">
                Admin
              </Link>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" />
              <span className="text-zinc-100 font-medium truncate">
                {activeItem?.label ?? "Control Centre"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {maintenanceEnabled ? (
              <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40 text-[11px]">
                Maintenance Active
              </Badge>
            ) : null}
            <Badge
              variant="outline"
              className="hidden sm:inline-flex border-zinc-700 text-zinc-300 text-[11px]"
            >
              Global Cal v{globalCalendarVersion}
            </Badge>
            <Link href="/dashboard" target="_blank">
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
              >
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                User App
              </Button>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

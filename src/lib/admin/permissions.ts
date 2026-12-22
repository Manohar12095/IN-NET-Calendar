import type { AdminRoleType } from "@/types/database";

export const ADMIN_PERMISSIONS = [
  "dashboard.read",
  "cms.read",
  "cms.write",
  "enquiries.read",
  "enquiries.manage",
  "themes.read",
  "themes.manage",
  "global_calendar.read",
  "global_calendar.manage",
  "encyclopedia.import",
  "geography.manage",
  "analytics.read",
  "seo.manage",
  "users.read",
  "users.update",
  "users.suspend",
  "users.support_access",
  "activity.read",
  "security.manage",
  "integrations.manage",
  "ai.manage",
  "settings.manage",
  "notifications.manage",
  "backup.create",
  "backup.restore",
  "system.health",
  "admin_roles.manage",
  "audit_logs.read",
  "custom_code.publish",
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

export const ROLE_RANK: Record<AdminRoleType, number> = {
  viewer: 1,
  editor: 2,
  admin: 3,
  superadmin: 4,
};

export interface AdminSidebarItem {
  id: string;
  order: number;
  label: string;
  segment: string;
  group: "overview" | "content" | "calendar" | "growth" | "users" | "system";
  icon: string;
  requiredPermission: AdminPermission;
}

export const ADMIN_SIDEBAR_ITEMS: readonly AdminSidebarItem[] = [
  {
    id: "dashboard",
    order: 1,
    label: "Dashboard",
    segment: "",
    group: "overview",
    icon: "LayoutDashboard",
    requiredPermission: "dashboard.read",
  },
  {
    id: "content",
    order: 2,
    label: "Content Management",
    segment: "content",
    group: "content",
    icon: "FileText",
    requiredPermission: "cms.read",
  },
  {
    id: "enquiries",
    order: 3,
    label: "Enquiries",
    segment: "enquiries",
    group: "content",
    icon: "Inbox",
    requiredPermission: "enquiries.read",
  },
  {
    id: "themes",
    order: 4,
    label: "Themes & Appearance",
    segment: "themes",
    group: "content",
    icon: "Palette",
    requiredPermission: "themes.read",
  },
  {
    id: "calendar-management",
    order: 5,
    label: "Calendar Management",
    segment: "calendar-management",
    group: "calendar",
    icon: "CalendarCog",
    requiredPermission: "global_calendar.read",
  },
  {
    id: "global-events",
    order: 6,
    label: "Global Events & Festivals",
    segment: "global-events",
    group: "calendar",
    icon: "Globe",
    requiredPermission: "global_calendar.read",
  },
  {
    id: "regional-calendars",
    order: 7,
    label: "Regional Calendar Management",
    segment: "regional-calendars",
    group: "calendar",
    icon: "MapPinned",
    requiredPermission: "geography.manage",
  },
  {
    id: "analytics",
    order: 8,
    label: "Visitors & Analytics",
    segment: "analytics",
    group: "growth",
    icon: "BarChart3",
    requiredPermission: "analytics.read",
  },
  {
    id: "seo",
    order: 9,
    label: "SEO Centre",
    segment: "seo",
    group: "growth",
    icon: "SearchCheck",
    requiredPermission: "seo.manage",
  },
  {
    id: "users",
    order: 10,
    label: "User Management",
    segment: "users",
    group: "users",
    icon: "Users",
    requiredPermission: "users.read",
  },
  {
    id: "user-details",
    order: 11,
    label: "User Details",
    segment: "user-details",
    group: "users",
    icon: "UserSearch",
    requiredPermission: "users.read",
  },
  {
    id: "activity",
    order: 12,
    label: "Activity Monitoring",
    segment: "activity",
    group: "users",
    icon: "Activity",
    requiredPermission: "activity.read",
  },
  {
    id: "security",
    order: 13,
    label: "Security Centre",
    segment: "security",
    group: "system",
    icon: "ShieldAlert",
    requiredPermission: "security.manage",
  },
  {
    id: "integrations",
    order: 14,
    label: "Integrations",
    segment: "integrations",
    group: "system",
    icon: "Plug",
    requiredPermission: "integrations.manage",
  },
  {
    id: "ai-management",
    order: 15,
    label: "AI Management",
    segment: "ai-management",
    group: "system",
    icon: "Sparkles",
    requiredPermission: "ai.manage",
  },
  {
    id: "settings",
    order: 16,
    label: "General Settings",
    segment: "settings",
    group: "system",
    icon: "Sliders",
    requiredPermission: "settings.manage",
  },
  {
    id: "notifications",
    order: 17,
    label: "Notifications",
    segment: "notifications",
    group: "system",
    icon: "Megaphone",
    requiredPermission: "notifications.manage",
  },
  {
    id: "backups",
    order: 18,
    label: "Backup & Restore",
    segment: "backups",
    group: "system",
    icon: "ArchiveRestore",
    requiredPermission: "backup.create",
  },
  {
    id: "system-health",
    order: 19,
    label: "System Health",
    segment: "system-health",
    group: "system",
    icon: "HeartPulse",
    requiredPermission: "system.health",
  },
  {
    id: "database",
    order: 20,
    label: "Database Management",
    segment: "database",
    group: "system",
    icon: "Database",
    requiredPermission: "system.health",
  },
  {
    id: "roles",
    order: 21,
    label: "Admin Access & Roles",
    segment: "roles",
    group: "system",
    icon: "KeyRound",
    requiredPermission: "admin_roles.manage",
  },
  {
    id: "audit-logs",
    order: 22,
    label: "Audit Logs",
    segment: "audit-logs",
    group: "system",
    icon: "ScrollText",
    requiredPermission: "audit_logs.read",
  },
] as const;

export const DEFAULT_ROLE_PERMISSIONS: Record<AdminRoleType, AdminPermission[]> = {
  viewer: [
    "dashboard.read",
    "cms.read",
    "enquiries.read",
    "themes.read",
    "global_calendar.read",
    "analytics.read",
    "users.read",
    "activity.read",
    "system.health",
    "audit_logs.read",
  ],
  editor: [
    "dashboard.read",
    "cms.read",
    "cms.write",
    "enquiries.read",
    "themes.read",
    "themes.manage",
    "global_calendar.read",
    "global_calendar.manage",
    "encyclopedia.import",
    "geography.manage",
    "analytics.read",
    "seo.manage",
    "ai.manage",
    "system.health",
  ],
  admin: ADMIN_PERMISSIONS.filter(
    (p) =>
      p !== "backup.restore" &&
      p !== "admin_roles.manage" &&
      p !== "custom_code.publish"
  ),
  superadmin: [...ADMIN_PERMISSIONS],
};

export function hasPermission(
  role: AdminRoleType,
  grantedPermissions: Iterable<string>,
  required: AdminPermission
): boolean {
  if (role === "superadmin") return true;
  for (const perm of grantedPermissions) {
    if (perm === required) return true;
  }
  return false;
}

export function getVisibleSidebarItems(params: {
  role: AdminRoleType;
  grantedPermissions: string[];
  hiddenItems?: string[];
  roleOverrides?: Record<string, string[]>;
  userOverrides?: Record<string, boolean>;
}): AdminSidebarItem[] {
  const hiddenSet = new Set(params.hiddenItems ?? []);
  const roleHiddenSet = new Set(params.roleOverrides?.[params.role] ?? []);

  return ADMIN_SIDEBAR_ITEMS.filter((item) => {
    if (!hasPermission(params.role, params.grantedPermissions, item.requiredPermission)) {
      return false;
    }
    if (params.role !== "superadmin") {
      if (hiddenSet.has(item.id) || roleHiddenSet.has(item.id)) {
        return false;
      }
      if (params.userOverrides && params.userOverrides[item.id] === false) {
        return false;
      }
    }
    return true;
  });
}

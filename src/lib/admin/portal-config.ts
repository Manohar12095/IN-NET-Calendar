import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import type { PublicHomeMode, SystemSettingsRow } from "@/types/database";

export interface MaintenanceConfig {
  enabled: boolean;
  message: string;
  expected_restore: string | null;
  read_only: boolean;
  scheduled_start: string | null;
  scheduled_end: string | null;
}

export interface SecurityPolicyConfig {
  minPasswordLength: number;
  requireUppercase: boolean;
  requireNumber: boolean;
  requireAdminMfa: boolean;
  sessionDurationHours: number;
  allowPublicSignup: boolean;
  allowGoogleAuth: boolean;
  allowAgentAccess: boolean;
  apiRateLimitPerMin: number;
  uploadMaxBytes: number;
  userStorageQuotaBytes: number;
  allowedMimeTypes: string[];
}

export interface ResolvedPortalConfig {
  adminPortalSlug: string;
  publicHomeMode: PublicHomeMode;
  maintenanceMode: MaintenanceConfig;
  businessDetails: {
    appName: string;
    companyName: string;
    website: string;
    supportUrl: string;
    copyright: string;
    description: string;
    legalInfo: string;
  };
  branding: {
    mainLogoUrl: string;
    altLogoUrl: string;
    faviconUrl: string;
    appIconUrl: string;
    loginArtwork: string;
    emailLogoUrl: string;
    socialImageUrl: string;
  };
  contactDetails: {
    supportEmail: string;
    contactEmail: string;
    phone: string;
    supportUrl: string;
    helpCentreUrl: string;
  };
  socialLinks: Array<{ label: string; url: string; visible?: boolean }>;
  seoDefaults: {
    defaultTitle: string;
    titleTemplate: string;
    defaultDescription: string;
    defaultKeywords: string[];
    googleVerification: string;
    bingVerification: string;
    analyticsId: string;
    enableSitemap: boolean;
    enableRobots: boolean;
    allowIndexing: boolean;
  };
  privacyCookies: {
    cookieConsentEnabled: boolean;
    analyticsConsentDefault: boolean;
    optionalTrackingDefault: boolean;
    retentionDays: number;
    privacyPolicyUrl: string;
  };
  visualSound: {
    animationsEnabled: boolean;
    transitionsEnabled: boolean;
    soundEffectsEnabled: boolean;
    notificationSoundsEnabled: boolean;
    respectReducedMotion: boolean;
  };
  formsEmail: {
    contactFormEnabled: boolean;
    spamFilterEnabled: boolean;
    emailProvider: string;
    fromName: string;
    fromEmail: string;
    smtpHost: string;
    smtpPort: number;
  };
  aiConfig: {
    preferredProvider: string;
    fallbackProvider: string;
    personality: string;
    systemInstructions: string;
    minConfidenceThreshold: number;
    dailyUserLimit: number;
    conversationRetentionDays: number;
    disabledTopics: string[];
  };
  securityConfig: SecurityPolicyConfig;
  customCode: {
    css: string;
    headScripts: string;
    footerScripts: string;
    analyticsScripts: string;
  };
  sidebarConfig: {
    hiddenItems: string[];
    roleOverrides: Record<string, string[]>;
  };
  globalCalendarVersion: number;
}

const DEFAULT_CONFIG: ResolvedPortalConfig = {
  adminPortalSlug: process.env.ADMIN_PORTAL_SLUG?.trim() || "innet-hq-portal",
  publicHomeMode: "cms_home",
  maintenanceMode: {
    enabled: false,
    message:
      "IN NET Calendar is undergoing scheduled maintenance. Please check back shortly.",
    expected_restore: null,
    read_only: false,
    scheduled_start: null,
    scheduled_end: null,
  },
  businessDetails: {
    appName: "IN NET Calendar",
    companyName: "IN NET CREATIONS",
    website: "https://in-net-calendar.vercel.app",
    supportUrl: "/contact",
    copyright: "IN NET CREATIONS",
    description:
      "AI-connected global personal planning & calendar intelligence platform",
    legalInfo: "Operated by IN NET CREATIONS",
  },
  branding: {
    mainLogoUrl: "/icon.svg",
    altLogoUrl: "/icon.svg",
    faviconUrl: "/icon.svg",
    appIconUrl: "/icon.svg",
    loginArtwork: "spline",
    emailLogoUrl: "",
    socialImageUrl: "",
  },
  contactDetails: {
    supportEmail: "innetcreations@gmail.com",
    contactEmail: "innetcreations@gmail.com",
    phone: "",
    supportUrl: "/contact",
    helpCentreUrl: "/faq",
  },
  socialLinks: [],
  seoDefaults: {
    defaultTitle: "IN NET Calendar — Global Calendar Intelligence & AI Planner",
    titleTemplate: "%s | IN NET Calendar",
    defaultDescription:
      "Manage events, tasks, regional festivals, global holidays, reminders, and AI planning.",
    defaultKeywords: [
      "calendar",
      "AI planner",
      "world holidays",
      "Tamil Nadu festivals",
      "tasks",
    ],
    googleVerification: "",
    bingVerification: "",
    analyticsId: "",
    enableSitemap: true,
    enableRobots: true,
    allowIndexing: true,
  },
  privacyCookies: {
    cookieConsentEnabled: true,
    analyticsConsentDefault: false,
    optionalTrackingDefault: false,
    retentionDays: 365,
    privacyPolicyUrl: "/privacy",
  },
  visualSound: {
    animationsEnabled: true,
    transitionsEnabled: true,
    soundEffectsEnabled: false,
    notificationSoundsEnabled: false,
    respectReducedMotion: true,
  },
  formsEmail: {
    contactFormEnabled: true,
    spamFilterEnabled: true,
    emailProvider: "resend",
    fromName: "IN NET Calendar",
    fromEmail: "notifications@innetcalendar.app",
    smtpHost: "",
    smtpPort: 587,
  },
  aiConfig: {
    preferredProvider: "google",
    fallbackProvider: "anthropic",
    personality: "practical, concise, timezone-aware",
    systemInstructions: "",
    minConfidenceThreshold: 0.6,
    dailyUserLimit: 100,
    conversationRetentionDays: 180,
    disabledTopics: [],
  },
  securityConfig: {
    minPasswordLength: 8,
    requireUppercase: false,
    requireNumber: true,
    requireAdminMfa: false,
    sessionDurationHours: 24,
    allowPublicSignup: true,
    allowGoogleAuth: true,
    allowAgentAccess: true,
    apiRateLimitPerMin: 120,
    uploadMaxBytes: 5 * 1024 * 1024,
    userStorageQuotaBytes: 100 * 1024 * 1024,
    allowedMimeTypes: [
      "image/png",
      "image/jpeg",
      "image/webp",
      "application/pdf",
      "text/calendar",
      "text/plain",
    ],
  },
  customCode: {
    css: "",
    headScripts: "",
    footerScripts: "",
    analyticsScripts: "",
  },
  sidebarConfig: {
    hiddenItems: [],
    roleOverrides: {},
  },
  globalCalendarVersion: 1,
};

let cachedConfig: ResolvedPortalConfig | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 10_000;

export function invalidatePortalConfigCache(): void {
  cachedConfig = null;
  cachedAt = 0;
}

function mergeJsonObject<T extends object>(base: T, override: unknown): T {
  if (!override || typeof override !== "object" || Array.isArray(override)) {
    return base;
  }
  return { ...base, ...(override as Partial<T>) };
}

export function normalizePortalSlug(raw: string | null | undefined): string {
  const cleaned = (raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "")
    .replace(/[^a-z0-9-_]/g, "");
  return cleaned || DEFAULT_CONFIG.adminPortalSlug;
}

function mapRowToConfig(row: SystemSettingsRow): ResolvedPortalConfig {
  return {
    adminPortalSlug: normalizePortalSlug(row.admin_portal_slug),
    publicHomeMode:
      row.public_home_mode === "redirect_login" ? "redirect_login" : "cms_home",
    maintenanceMode: mergeJsonObject(
      DEFAULT_CONFIG.maintenanceMode,
      row.maintenance_mode
    ),
    businessDetails: mergeJsonObject(
      DEFAULT_CONFIG.businessDetails,
      row.business_details
    ),
    branding: mergeJsonObject(DEFAULT_CONFIG.branding, row.branding),
    contactDetails: mergeJsonObject(
      DEFAULT_CONFIG.contactDetails,
      row.contact_details
    ),
    socialLinks: Array.isArray(row.social_links)
      ? (row.social_links as ResolvedPortalConfig["socialLinks"])
      : DEFAULT_CONFIG.socialLinks,
    seoDefaults: mergeJsonObject(DEFAULT_CONFIG.seoDefaults, row.seo_defaults),
    privacyCookies: mergeJsonObject(
      DEFAULT_CONFIG.privacyCookies,
      row.privacy_cookies
    ),
    visualSound: mergeJsonObject(DEFAULT_CONFIG.visualSound, row.visual_sound),
    formsEmail: mergeJsonObject(DEFAULT_CONFIG.formsEmail, row.forms_email),
    aiConfig: mergeJsonObject(DEFAULT_CONFIG.aiConfig, row.ai_config),
    securityConfig: mergeJsonObject(
      DEFAULT_CONFIG.securityConfig,
      row.security_config
    ),
    customCode: mergeJsonObject(DEFAULT_CONFIG.customCode, row.custom_code),
    sidebarConfig: mergeJsonObject(
      DEFAULT_CONFIG.sidebarConfig,
      row.sidebar_config
    ),
    globalCalendarVersion:
      typeof row.global_calendar_version === "number"
        ? row.global_calendar_version
        : 1,
  };
}

export async function getPortalConfig(options?: {
  bypassCache?: boolean;
}): Promise<ResolvedPortalConfig> {
  if (
    !options?.bypassCache &&
    cachedConfig &&
    Date.now() - cachedAt < CACHE_TTL_MS
  ) {
    return cachedConfig;
  }

  if (!isSupabaseConfigured()) {
    return DEFAULT_CONFIG;
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("system_settings")
      .select("*")
      .eq("key", "default")
      .maybeSingle();

    if (error || !data) {
      cachedConfig = DEFAULT_CONFIG;
      cachedAt = Date.now();
      return DEFAULT_CONFIG;
    }

    const mapped = mapRowToConfig(data);
    cachedConfig = mapped;
    cachedAt = Date.now();
    return mapped;
  } catch {
    cachedConfig = DEFAULT_CONFIG;
    cachedAt = Date.now();
    return DEFAULT_CONFIG;
  }
}

export async function getPublicSiteMetadata(): Promise<{
  publicHomeMode: PublicHomeMode;
  maintenanceMode: MaintenanceConfig;
  businessDetails: ResolvedPortalConfig["businessDetails"];
  branding: ResolvedPortalConfig["branding"];
  contactDetails: ResolvedPortalConfig["contactDetails"];
  socialLinks: ResolvedPortalConfig["socialLinks"];
  seoDefaults: ResolvedPortalConfig["seoDefaults"];
  privacyCookies: ResolvedPortalConfig["privacyCookies"];
  visualSound: ResolvedPortalConfig["visualSound"];
  globalCalendarVersion: number;
}> {
  const cfg = await getPortalConfig();
  // Intentionally omits adminPortalSlug, formsEmail internal settings, securityConfig, and customCode secrets
  return {
    publicHomeMode: cfg.publicHomeMode,
    maintenanceMode: cfg.maintenanceMode,
    businessDetails: cfg.businessDetails,
    branding: cfg.branding,
    contactDetails: cfg.contactDetails,
    socialLinks: cfg.socialLinks,
    seoDefaults: cfg.seoDefaults,
    privacyCookies: cfg.privacyCookies,
    visualSound: cfg.visualSound,
    globalCalendarVersion: cfg.globalCalendarVersion,
  };
}

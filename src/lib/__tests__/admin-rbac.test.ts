import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  ADMIN_PERMISSIONS,
  ADMIN_SIDEBAR_ITEMS,
  DEFAULT_ROLE_PERMISSIONS,
  getVisibleSidebarItems,
  hasPermission,
} from "@/lib/admin/permissions";
import {
  buildTotpUri,
  generateMfaRecoveryCodes,
  generateTotpSecret,
  verifyTotpCode,
} from "@/lib/admin/auth";
import {
  getPublicSiteMetadata,
  normalizePortalSlug,
} from "@/lib/admin/portal-config";

function computeTestTotp(secretBase32: string, stepOffset = 0): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of secretBase32.toUpperCase()) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  const secret = Buffer.from(bytes);
  const step = Math.floor(Date.now() / 1000 / 30) + stepOffset;
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = crypto.createHmac("sha1", secret).update(counter).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const binary =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}

describe("Admin RBAC & 22-module Sidebar Governance", () => {
  it("defines all 22 navigation modules and enforces 4-tier permissions", () => {
    expect(ADMIN_SIDEBAR_ITEMS).toHaveLength(22);

    // Viewer: strictly read-only
    expect(hasPermission("viewer", DEFAULT_ROLE_PERMISSIONS.viewer, "dashboard.read")).toBe(true);
    expect(hasPermission("viewer", DEFAULT_ROLE_PERMISSIONS.viewer, "users.read")).toBe(true);
    expect(hasPermission("viewer", DEFAULT_ROLE_PERMISSIONS.viewer, "cms.write")).toBe(false);
    expect(hasPermission("viewer", DEFAULT_ROLE_PERMISSIONS.viewer, "users.update")).toBe(false);
    expect(hasPermission("viewer", DEFAULT_ROLE_PERMISSIONS.viewer, "backup.restore")).toBe(false);

    // Editor: content & events, no security/users suspend/restore
    expect(hasPermission("editor", DEFAULT_ROLE_PERMISSIONS.editor, "cms.write")).toBe(true);
    expect(hasPermission("editor", DEFAULT_ROLE_PERMISSIONS.editor, "global_calendar.manage")).toBe(true);
    expect(hasPermission("editor", DEFAULT_ROLE_PERMISSIONS.editor, "security.manage")).toBe(false);
    expect(hasPermission("editor", DEFAULT_ROLE_PERMISSIONS.editor, "users.suspend")).toBe(false);

    // Admin: operational control, but restricted from superadmin-only controls
    expect(hasPermission("admin", DEFAULT_ROLE_PERMISSIONS.admin, "users.suspend")).toBe(true);
    expect(hasPermission("admin", DEFAULT_ROLE_PERMISSIONS.admin, "security.manage")).toBe(true);
    expect(hasPermission("admin", DEFAULT_ROLE_PERMISSIONS.admin, "backup.restore")).toBe(false);
    expect(hasPermission("admin", DEFAULT_ROLE_PERMISSIONS.admin, "admin_roles.manage")).toBe(false);
    expect(hasPermission("admin", DEFAULT_ROLE_PERMISSIONS.admin, "custom_code.publish")).toBe(false);

    // Superadmin: unrestricted across all permissions
    for (const perm of ADMIN_PERMISSIONS) {
      expect(hasPermission("superadmin", DEFAULT_ROLE_PERMISSIONS.superadmin, perm)).toBe(true);
    }
  });

  it("filters sidebar items by role, hiddenItems, roleOverrides, and userOverrides", () => {
    const superItems = getVisibleSidebarItems({
      role: "superadmin",
      grantedPermissions: DEFAULT_ROLE_PERMISSIONS.superadmin,
      hiddenItems: ["security", "backups"],
    });
    expect(superItems).toHaveLength(22);

    const viewerItems = getVisibleSidebarItems({
      role: "viewer",
      grantedPermissions: DEFAULT_ROLE_PERMISSIONS.viewer,
    });
    expect(viewerItems.some((item) => item.id === "security")).toBe(false);
    expect(viewerItems.some((item) => item.id === "admin-roles")).toBe(false);
    expect(viewerItems.some((item) => item.id === "dashboard")).toBe(true);

    const filteredAdmin = getVisibleSidebarItems({
      role: "admin",
      grantedPermissions: DEFAULT_ROLE_PERMISSIONS.admin,
      hiddenItems: ["seo"],
      roleOverrides: { admin: ["enquiries"] },
      userOverrides: { integrations: false },
    });
    const ids = new Set(filteredAdmin.map((i) => i.id));
    expect(ids.has("seo")).toBe(false);
    expect(ids.has("enquiries")).toBe(false);
    expect(ids.has("integrations")).toBe(false);
    expect(ids.has("dashboard")).toBe(true);
  });
});

describe("Hidden Portal Slug & TOTP MFA Crypto", () => {
  it("normalizes hidden portal slugs safely and never leaks sensitive config in public metadata", async () => {
    expect(normalizePortalSlug("/InNet-HQ-2027/")).toBe("innet-hq-2027");
    expect(normalizePortalSlug("///$$$///")).toBe("innet-hq-portal");

    const publicMeta = await getPublicSiteMetadata();
    expect("adminPortalSlug" in publicMeta).toBe(false);
    expect("customCode" in publicMeta).toBe(false);
    expect("securityConfig" in publicMeta).toBe(false);
    expect("formsEmail" in publicMeta).toBe(false);
  });

  it("generates RFC 6238 TOTP secrets, validates live OTP codes, and hashes recovery codes", () => {
    const secret = generateTotpSecret();
    expect(secret.length).toBeGreaterThanOrEqual(32);

    const uri = buildTotpUri({ secret, loginId: "innet-owner" });
    expect(uri).toContain("otpauth://totp/");
    expect(uri).toContain(`secret=${secret}`);

    const validOtp = computeTestTotp(secret, 0);
    expect(verifyTotpCode(secret, validOtp, 1)).toBe(true);

    const invalidOtp = validOtp === "000000" ? "999999" : "000000";
    expect(verifyTotpCode(secret, invalidOtp, 1)).toBe(false);
    expect(verifyTotpCode(secret, "not-a-code", 1)).toBe(false);

    const recovery = generateMfaRecoveryCodes(8);
    expect(recovery.plaintextCodes).toHaveLength(8);
    expect(recovery.hashedCodes).toHaveLength(8);
    expect(recovery.plaintextCodes[0]).toMatch(/^[0-9A-F]{5}-[0-9A-F]{5}$/);
    expect(recovery.hashedCodes[0]).toMatch(/^[0-9a-f]{64}$/);
  });
});

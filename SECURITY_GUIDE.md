# Security & Privacy Engineering Guide

Security is enforced on the server, in Edge middleware, in PostgreSQL RLS policies, and in cryptography helpers across IN NET Calendar.

---

## 1. Hidden Admin Portal Isolation

- **Stealth URL Routing:** Unauthenticated or authenticated probes to `/admin` and `/admin/*` return **HTTP 404 Not Found** in `src/lib/supabase/middleware.ts` whenever `admin_portal_slug` differs from `"admin"`.
- **Non-Disclosure:** `getPublicSiteMetadata()`, `sitemap.xml`, `robots.txt`, and public APIs explicitly strip `adminPortalSlug`, `customCode`, `securityConfig`, and `formsEmail`.
- **Isolated Credential Store:** Admin users live in `public.admin_users`, isolated from public consumer accounts in `auth.users`/`public.profiles`.
- **Database & App Password Protection:**
  - App-managed admin passwords hash via **Argon2id** (`@node-rs/argon2`).
  - Manual/SQL-inserted passwords on `public.admin_users` trigger `hash_admin_password_on_write()` (`pgcrypto` bcrypt `bf` cost 12) automatically before write.
  - Accounts lock out for 15 minutes after 5 consecutive failures (`failed_attempts`, `locked_until`).

---

## 2. Admin Sessions, 4-Tier RBAC & TOTP MFA

- **Session Cookie (`innet_admin_session`):** HttpOnly, SameSite=Lax, HTTPS-only in production, HMAC-SHA256 signed with `ADMIN_SESSION_SECRET`, paired with SHA-256 session token lookup in `public.admin_sessions` supporting instant individual or bulk revocation.
- **RFC 6238 TOTP MFA:** Supports Google Authenticator / Authy (`SHA1`, 6 digits, 30s period, ±1 window step tolerance) plus 8 single-use recovery codes stored exclusively as SHA-256 hashes (`mfa_recovery_hashes`).
- **29 Granular Permissions:** Checked server-side in `requireAdminApiAccess()` and `requireAdminPageContext()` across `viewer`, `editor`, `admin`, and `superadmin`. Only `superadmin` holds `backup.restore`, `admin_roles.manage`, and `custom_code.publish`.

---

## 3. Transport, Injection, CSRF, SSRF & Upload Guards

- **Security Headers (`next.config.ts`):** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`, strict CSP (`frame-ancestors 'none'`, `object-src 'none'`).
- **Same-Origin & Body Size Enforcement (`src/lib/security/request-guard.ts`):** Mutation endpoints verify `Sec-Fetch-Site`/`Origin` and enforce bounded JSON payload sizes via `parseJsonBodyWithLimit()`.
- **Encrypted Integration & OAuth Secrets:** External OAuth tokens (`external_calendar_connections`, integrations) are encrypted at rest using **AES-256-GCM** (`v1.` envelope in `src/lib/integrations/crypto.ts`).
- **Zero Exposed Secrets in UI:** Passwords, MFA secrets, OAuth refresh tokens, private API keys, and recovery hashes are stripped prior to API responses and admin DTO serialization.
- **Upload Enforcement (`/api/storage/upload`):** Validates authenticated sessions, MIME type allowlists, admin-configured `uploadMaxBytes`, and user storage quotas (`userStorageQuotaBytes`).
- **Executable Custom Code Restriction:** Admin HTML/CSS/JS snippet publishing is locked to `superadmin` (`custom_code.publish`), requires sanitization checks, and never bypasses CSP headers.

---

## 4. Privacy & Auditing Safeguards

- **Consent-First Analytics & Location:** Public visitor tracking honors cookie/analytics consent without covert device fingerprinting. Browser geolocation is **never** accessed silently — it activates only upon explicit user action.
- **Reason-Coded Support Inspection:** Administrative inspection of personal calendar or AI data requires explicit `users.support_access` permission and writes a mandatory **reason code** into `public.admin_support_access_logs` plus the append-only `public.admin_activity_logs`.
- **Up-to-Date Disclosure:** All collection purposes, OAuth sync scopes, and retention/deletion controls are documented publicly at `/privacy`.

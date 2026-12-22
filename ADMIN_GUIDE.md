# Admin Control Centre Guide

The **Admin Control Centre** provides centralized governance over IN NET Calendar's public website, global calendar database, themes, users, security monitoring, analytics, backups, and AI knowledge base.

---

## 1. Stealth URL Routing & Isolation

To prevent unauthorized discovery of administrative login screens:

- Public requests to `/admin` or `/admin/*` return **HTTP 404 Not Found** (`middleware.ts`) whenever `admin_portal_slug` differs from `"admin"`.
- The default configured portal slug is **`innet-hq-portal`** (resolved from `system_settings.admin_portal_slug` with fallback to `ADMIN_PORTAL_SLUG` or `innet-hq-portal`).
- Your hidden Admin URL follows the pattern:
  `https://<your-domain>/<admin_portal_slug>/login`
- The secret `admin_portal_slug` is **never** included in `sitemap.xml`, `robots.txt`, public HTML metadata, or public API payloads.
- You can customize `admin_portal_slug` anytime under **General Settings** in the Admin Control Centre (only valid lowercase URL characters `[a-z0-9-_]`).

---

## 2. Creating Your First Superadmin Account

Admin accounts are stored in **`public.admin_users`**, completely separate from consumer `auth.users` / `public.profiles`.

After running migrations `0006`–`0011` in Supabase, run this SQL in the Supabase SQL Editor (replace the login ID, plaintext temporary password, name, and email):

```sql
insert into public.admin_users (
  login_id,
  password_hash,
  display_name,
  email,
  role,
  is_active
)
values (
  'innet-owner',
  'ReplaceWithStrongTemporaryPassword!2027',
  'Manohar (Superadmin)',
  'innetcreations@gmail.com',
  'superadmin',
  true
);
```

- The database trigger `hash_admin_password_on_write()` (`0006_admin_rbac_and_security.sql`) automatically hashes plaintext values written to `password_hash` with **`crypt(..., gen_salt('bf', 12))`** using `pgcrypto` before committing to disk.
- Application-created admins use **Argon2id** (`@node-rs/argon2`). Both hashes verify seamlessly during sign-in.
- After 5 failed login attempts, an account locks automatically for 15 minutes (`locked_until`).

---

## 3. Enabling Mandatory TOTP 2FA (MFA)

1. Sign in at `/<admin_portal_slug>/login`.
2. Open **Security Centre** in the sidebar.
3. Click **Set Up Authenticator (TOTP)**, scan the `otpauth://` URI/QR secret in Google Authenticator or Authy, and verify a live 6-digit code.
4. Save your 8 single-use backup recovery codes (`XXXXX-XXXXX`) offline.
5. Optionally enforce **Require Admin MFA** globally in **General Settings → Security**.

---

## 4. Roles & Permissions Matrix (4 Tiers, 29 Permissions)

Roles are enforced **server-side** on every route (`requireAdminPageContext` & `requireAdminApiAccess`):

| Role | Intended Responsibility | Explicitly Restricted From |
| --- | --- | --- |
| **Viewer** | Read-only audit across dashboards, CMS, enquiries, themes, global events, users, analytics, and logs | Creating, editing, publishing, suspending, or modifying any configuration |
| **Editor** | Manage CMS entries, themes, festival schedules, global events, encyclopedia imports, geography, SEO, and AI KB | Managing user accounts/suspensions, security settings, admin roles, backups, or custom code |
| **Admin** | Operational administration: users, enquiries, integrations, notifications, security settings, creating backups | Restoring database backups (`backup.restore`), managing Admin Roles (`admin_roles.manage`), publishing executable Custom Code (`custom_code.publish`) |
| **Superadmin** | Unrestricted platform authority | N/A (can also configure global sidebar visibility overrides per role and per admin) |

---

## 5. All 22 Admin Sidebar Modules

| # | Module | Route (`/<portalSlug>/...`) | Key Functions |
| --- | --- | --- | --- |
| 1 | Dashboard | `/` | Live DB counters, traffic chart + CSV export, latest enquiries, unanswered AI questions review/KB approval, system checklist |
| 2 | Content Management | `/content` | 21 extensible CMS types; draft/review/published/scheduled/archived workflow; dedicated **SEO** and **Tamil (`தமிழ்`)** tabs with manual translation review status |
| 3 | Enquiries | `/enquiries` | Multi-status inbox (new/read/in_progress/replied/resolved/spam/deleted), staff assignment, internal notes, email reply history, CSV export |
| 4 | Themes & Appearance | `/themes` | **23 built-in themes** + custom theme CRUD, gradient/glass/radius tokens, preview, import/export JSON, Festival Theme Automation rules with date ranges, region targeting & priority |
| 5 | Calendar Management | `/calendar-management` | Global calendar collections, global CRUD on shared events, recurring update scopes (`this_year`, `future`, `series`, `exception`, `discontinue`), instant `global_calendar_version` propagation |
| 6 | Global Events & Festivals | `/global-events` | Encyclopedia **V1 + V2 + V3** import batch runner, duplicate detection preview, conflict review, multi-calendar date computation (`2025`–`2027+`), 8-tier source verification |
| 7 | Regional Calendar Management | `/regional-calendars` | Geography hierarchy (`Country -> State/Province -> District/County -> Municipality -> Locality`), boundary reorganization (without corrupting personal histories), geo event filtering |
| 8 | Visitors & Analytics | `/analytics` | Consent-aware visit counts, unique/returning visitors, top pages, device/OS/browser breakdown, country/region counts, CSV export |
| 9 | SEO Centre | `/seo` | Staff-only on-page SEO audit scores, duplicate title detection, missing alt/description checks, canonical/sitemap/robots validation |
| 10 | User Management | `/users` | Search/filter user accounts, view status/location/verification, suspend/restore accounts |
| 11 | User Details | `/user-details` | Comprehensive user profile inspector explicitly distinguishing user-provided vs. inferred fields, location history, activity timeline; private events/AI inspection gated behind mandatory **reason codes** & `users.support_access` audit logging |
| 12 | Activity Monitoring | `/activity` | System-wide paginated telemetry timeline across logins, calendar/task mutations, API/agent requests, AI calls, sync runs |
| 13 | Security Centre | `/security` | Admin TOTP MFA setup, failed login tracking, active admin session list & single-click session revocation |
| 14 | Integrations | `/integrations` | System-wide view of Google Calendar sync, Microsoft Outlook sync, email/messaging webhooks, and error state |
| 15 | AI Management | `/ai-management` | Verified AI Knowledge Base entries (EN + Tamil), unanswered question queue, topic blocks, provider & confidence threshold controls |
| 16 | General Settings | `/settings` | **13 centralized setting groups**: Business Details, Branding/Logos, Contact, Social Links, SEO/Analytics, Cookies/Privacy, Visual Effects/Sound, Forms/Email, AI Assistant, Languages, Security, Maintenance Mode (with admin bypass), and Superadmin-only Custom Code |
| 17 | Notifications | `/notifications` | Send targeted global/country/state/district announcements, maintenance notices, or festival blasts respecting user opt-in consent |
| 18 | Backup & Restore | `/backups` | Manual & snapshot backups, downloadable JSON bundles (`system-backups` storage bucket), verified dry-run checks, confirmation-gated Superadmin restore |
| 19 | System Health | `/system-health` | Live status checks across DB, Auth, Storage, AI providers, Email, Push VAPID, Cron endpoints, and active OAuth providers |
| 20 | Database Management | `/database` | Live row counts across core & global tables, migration verification checklist, and cache/version invalidation actions |
| 21 | Admin Access & Roles | `/roles` | Create/manage admins (`viewer`/`editor`/`admin`/`superadmin`), role permission matrix editor, sidebar visibility toggles |
| 22 | Audit Logs | `/audit-logs` | Append-only security & change log with search and CSV export |

---

## 6. CMS Tamil Workflow & Translation Integrity

Every CMS entry supports an independent **Tamil (`தமிழ்`)** tab storing UTF-8 Unicode `ta_title`, `ta_description`, `ta_body`, `ta_seo_title`, `ta_meta_description`, `ta_slug`, and `ta_faqs`. Translation review state (`untranslated`, `draft`, `needs_review`, `approved`) is tracked explicitly so unreviewed machine text is never published accidentally.

# IN NET Calendar

**Global Calendar Intelligence, Personal Productivity & Super Admin Ecosystem — powered by IN NET CREATIONS**

> Personalize your calendar by country, state, district, and city; track tasks with automatic urgency; switch cleanly across 9 Google/Outlook-grade calendar views; sync Google Calendar & Microsoft Outlook Calendar independently; and administer global events, CMS content, themes, and security from a hidden Admin Control Centre.

- **Live Website:** https://in-net-calendar.vercel.app
- **User Dashboard:** https://in-net-calendar.vercel.app/dashboard
- **Contact:** innetcreations@gmail.com
- **Company:** IN NET CREATIONS (Creator: Manohar)

---

## Documentation Suite

| Document | Audience & Scope |
| --- | --- |
| [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) | Architectural plan across Phases 1–10, additive design principles, and module inventory |
| [ADMIN_GUIDE.md](./ADMIN_GUIDE.md) | Hidden Admin Control Centre setup, Superadmin SQL activation, 4-tier RBAC, TOTP MFA, and all 22 modules |
| [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) | Migrations `0001`–`0011`, table inventory, RLS isolation, triggers, and Storage buckets |
| [EVENT_DATABASE_GUIDE.md](./EVENT_DATABASE_GUIDE.md) | Structured Global Event schema, movable calendar engines (Hijri, Hindu/Tamil, Christian, Hebrew, Chinese, etc.), and propagation |
| [EVENT_IMPORT_GUIDE.md](./EVENT_IMPORT_GUIDE.md) | Processing `V1`–`V4` Encyclopedias, ISO 3166 Section W geography, deduplication, Kallakurichi/Koovagam & Panama Herrera corrections, and admin verification |
| [CALENDAR_FEATURES.md](./CALENDAR_FEATURES.md) | 9 calendar views, multi-calendars, sharing, RSVP, scheduling assistant, booking links, ICS/NLP, and EN/TA workspace |
| [INTEGRATION_GUIDE.md](./INTEGRATION_GUIDE.md) | Independent Google Calendar & Microsoft Outlook OAuth sync, Gmail/Outlook email, Telegram, WhatsApp, Slack, Discord, and webhooks |
| [SECURITY_GUIDE.md](./SECURITY_GUIDE.md) | Hidden admin routing, Argon2/pgcrypto credentials, RFC 6238 MFA, SSRF/CSRF guards, AES-256-GCM encryption, and privacy controls |
| [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) | Public REST API (`/api/v1/*`), OpenAPI 3.1, all 17 Remote MCP tools (`/api/mcp`), and agent linking |
| [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) | Supabase migration runbook, initial Superadmin setup, environment variables, Vercel deploy, cron jobs, and test verification |
| [CHANGELOG.md](./CHANGELOG.md) | Additive upgrade changelog |

---

## Core Capabilities

### 1. Personal & Professional Calendar Ecosystem
- **9 Calendar Views:** Day, Work Week, Week, Month, Year, Agenda, Schedule, List, and Custom Date Range.
- **Multi-Calendar Workspace:** Independent Personal, Work, Family, Birthdays, Holidays, Festivals, Projects, or Travel calendars with per-calendar colors, visibility toggles, and sharing (`free_busy`, `read`, `write`, `manage`, `owner`).
- **Recurring Series & Split Edits:** Standard `RRULE` editor supporting editing `occurrence`, `future` occurrences (series split), or the entire `series`, alongside exceptions, all-day/multi-day events, meeting links, availability (`busy`/`free`/`tentative`/`out_of_office`), and privacy (`default`/`public`/`private`).
- **Invitations & Scheduling Assistant:** Invite attendees with RSVP status (`pending`/`accepted`/`declined`/`tentative`), find mutually free slots across attendees/timezones via `/api/scheduling/find-time`, apply reusable event templates, and share public booking pages at `/book/[slug]`.
- **Natural-Language Quick Add & ICS Interop:** Instant browser parsing (`chrono-node`), `.ics` import/export (`/api/calendar/import-ics`, `/api/export/ics`), live tokenized `.ics` subscribe feed (`/api/feed/ics`), JSON backups, print layouts, and keyboard shortcuts (`N`, `T`, `Ctrl/⌘ + K`, `Ctrl/⌘ + J`).
- **Bilingual UI:** Instant English (`EN`) and Tamil (`தமிழ்`) UI switching in the workspace sidebar/topbar.

### 2. Global Calendar Intelligence & Regional Personalization
- **Encyclopedia V1 + V2 + V3 + V4 Database Engine:** Structured parser and idempotent importer processing all four encyclopedia source volumes (`V1`–`V4` + `MASTER_README`) in `supabase/seed/encyclopedia/`, ingesting global/India locality records (`T`, `U1`–`U6`, `V`) and `249` ISO 3166-1 countries (`251` total entries) + `5,046` ISO subdivisions (`W`), enforcing canonical deduplication, verification priority rules, Panama Herrera alignment, and mandatory Kallakurichi/Koovagam district correction.
- **Movable & Traditional Calendar Systems (`src/lib/global-calendar/date-systems.ts`):** Gregorian, Hijri, Christian (Western & Orthodox computus), Hebrew, Hindu lunisolar, Tamil solar/festival rules, Buddhist, Chinese lunisolar, Sikh, Badí', Zoroastrian, Ethiopian, Nepali Bikram Sambat, and Japanese traditional rules — distinguishing confirmed official holidays from estimated/lunar-provisional dates.
- **Location Onboarding & 11 Configurable Layers:** New users set Country → State/Province → District/County → City/Locality → Timezone (plus optional explicit-consent browser geolocation and saved travel destinations). Independently toggle International events, Global awareness days, Country holidays, State holidays, District festivals, City festivals, Religious events, Cultural festivals, Sports & entertainment, Astronomy/seasonal, and Personal events.
- **Global Propagation:** Changes made by administrators bump `system_settings.global_calendar_version` and propagate cleanly across all calendar views, search, recommendations, AI answers, API v1 endpoints, and exports without ever mutating personal events.

### 3. Hidden Super Admin Control Centre
- **Stealth Portal Slug Routing:** Default `/admin` returns HTTP `404` when `admin_portal_slug` (default `innet-hq-portal`, configurable in Admin Settings) is active. Admin credentials live in `public.admin_users`, isolated from public `auth.users`/`profiles`.
- **4-Tier RBAC + TOTP MFA:** `viewer`, `editor`, `admin`, and `superadmin` across 29 server-verified permissions, configurable sidebar visibility, optional/mandatory RFC 6238 TOTP 2FA with recovery codes, lockout after 5 failures, and immutable `admin_activity_logs`.
- **22 Admin Modules:** Dashboard overview & AI unanswered question resolution, Content Management (21 CMS types with SEO & Tamil tabs), Enquiries inbox, 23 Themes & Festival Rules, Global Calendar Management, Global Events & Encyclopedias Import/Verification, Regional Geography Management, Consent-based Visitors & Analytics, Staff SEO Centre, User Management, Reason-coded Audited User Details, System Activity Monitoring, Security Centre, Integrations Monitor, AI & KB Management, 13-group Settings Centre, Notifications & Announcements, Backup & Restore, System Health, Database Inspector, Admin Roles, and Audit Logs.

### 4. AI Assistant, Public API v1, MCP & Integrations
- **AI Calendar Intelligence (`/api/chat`):** Google Gemini (`@ai-sdk/google`) primary with Anthropic Claude (`@ai-sdk/anthropic`) fallback, regional festival context, verified Admin Knowledge Base lookup, automatic capture of low-confidence questions to `ai_unanswered_questions`, confirmation cards, and one-click Undo.
- **Independent Calendar Sync:** Dedicated OAuth connections for Google Calendar and Microsoft Outlook Calendar (`/api/calendar-sync/*`) with incremental sync tokens, loop prevention, and separate state from Gmail/Outlook email notifications.
- **Developer & Agent API:** Scoped Argon2id API keys (`innet_sk_...`), human-approved agent linking, `/api/v1/*` endpoints, OpenAPI 3.1 spec (`/api/v1/openapi.json`), `/docs`, and 17 Streamable HTTP MCP tools (`/api/mcp`).

---

## Tech Stack (Verified Against Workspace)

- **Framework & Runtime:** Next.js `^15.5.29` (App Router), React `^19.3.1`, TypeScript `^5.8.0`, Node `>=20.9.0`
- **Styling & UI:** Tailwind CSS `^4.3.5`, Radix UI primitives, Lucide React, Recharts, Spline WebGL viewer
- **State & Validation:** TanStack React Query `^5.108.7`, Zustand `^5.1.0`, React Hook Form, Zod `^4.6.7`
- **Database, Auth & Storage:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`, Postgres RLS, Storage buckets)
- **Scheduling & Calendar Engines:** `rrule`, `chrono-node`, `date-fns`, `date-fns-tz`, `ics`
- **AI & Agent Protocol:** Vercel AI SDK (`ai`, `@ai-sdk/google`, `@ai-sdk/anthropic`), `@modelcontextprotocol/sdk`
- **Security & Infra:** `@node-rs/argon2`, `web-push`, `resend`, `@upstash/ratelimit`, `@serwist/next` (PWA `/sw.js`), `@sentry/nextjs`
- **Testing:** Vitest `^4.1.0` (unit tests), Playwright `^1.51.1` (E2E tests)

---

## Quick Verification Commands

```powershell
npm.cmd run typecheck   # TypeScript strict check
npm.cmd run lint        # Next.js ESLint check
npm.cmd run test        # Vitest unit suite (9 files, 82 tests)
npm.cmd run build       # Production Next.js + Serwist build
npm.cmd run test:e2e    # Playwright E2E suite against production build
```

See [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) for SQL migrations (`0001`–`0011`), environment variables, and Superadmin onboarding.

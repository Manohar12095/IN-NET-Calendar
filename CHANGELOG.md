# Changelog — IN NET Calendar

All changes below were built additively on top of existing IN NET Calendar functionality.

---

## [Global Calendar Intelligence & Admin Control Centre Upgrade] — 2026-12-22

### Added
- **Hidden Admin Control Centre (`/(hidden-admin)/[portalSlug]/*`):**
  - Stealth URL routing (`/admin` returns HTTP `404` when configured slug differs from `"admin"`).
  - Isolated `public.admin_users` credentials with Argon2id + `pgcrypto` trigger hashing, account lockout, HMAC cookies, RFC 6238 TOTP MFA + recovery codes, 4-tier RBAC (`viewer`, `editor`, `admin`, `superadmin`), and 29 granular permissions.
  - All 22 Admin Sidebar modules with configurable visibility overrides.
- **Public CMS, Enquiries, Themes & Analytics:**
  - Public landing (`/`), `/blog`, `/blog/[slug]`, `/faq`, `/contact`, `/p/[slug]`, `/maintenance`, dynamic `/sitemap.xml`, and `/robots.txt`.
  - Extensible 21-type CMS registry with dedicated SEO tabs, bilingual English + Tamil (`தமிழ்`) tabs, and manual translation status review.
  - 23 built-in themes + custom theme builder + festival theme automation rules with priority/region filters.
  - Enquiries inbox with assignments, notes, replies, spam tagging, and CSV export.
  - Consent-based visitor analytics and staff-only SEO diagnostics.
  - Centralized 13-group Settings Centre and Supabase Storage bucket upload governance (`0011`).
- **Global Event Database & Encyclopedia Engine:**
  - Preserved `World_Calendar_Events_Encyclopedia_V1.txt`, `V2_NEW_CONTENT_ONLY.txt`, and `V3_NEW_CONTENT_ONLY.txt` in `supabase/seed/encyclopedia/`.
  - Structured parser, deduplication, preview/commit importer, and 8-tier source verification workflow.
  - Enforced mandatory administrative boundary fix mapping Koovagam Koothandavar Festival cleanly to `India -> Tamil Nadu -> Kallakurichi -> Koovagam`.
  - Multi-calendar movable date engine (`gregorian`, `hijri`, `christian`, `hebrew`, `hindu_lunisolar`, `tamil`, `buddhist`, `tibetan`, `chinese_lunisolar`, `sikh`, `badi`, `zoroastrian`, `ethiopian`, `bikram_sambat`, `japanese_traditional`) with cached ICU resolution and sunset/provisional flags.
- **Geographic Personalization & Bilingual UI:**
  - Enhanced onboarding & Settings (`RegionPersonalizationPanel`) supporting Country/State/District/City/Timezone, optional explicit geolocation, saved travel locations, and 11 toggleable calendar layers.
  - Instant `EN / தமிழ்` workspace language toggle across Sidebar, TopBar, and workspace labels.
- **Google Calendar & Outlook Feature Parity:**
  - All 9 views (`day`, `work_week`, `week`, `month`, `year`, `agenda`, `schedule`, `list`, `custom_range`).
  - Multiple `user_calendars`, calendar sharing (`free_busy`, `read`, `write`, `manage`, `owner`), event attendees & RSVP, Scheduling Assistant (`/api/scheduling/find-time`), reusable templates, public `/book/[slug]` booking links, `.ics` import, NLP `chrono-node` quick add, and `future` recurring series splits.
- **Independent External Calendar Sync & Extended AI/API:**
  - Dedicated OAuth sync flows & delta runner for Google Calendar and Microsoft Outlook Calendar + `/api/cron/calendar-sync`.
  - AI planner tools (`get_global_and_regional_events`, `search_verified_knowledge_base`, `record_unanswered_question`).
  - 6 additive `/api/v1/*` endpoints (`global-events`, `countries`, `regions`, `recommendations`, `free-busy`, `calendars`), 2 new MCP tools (`get_global_events`, `list_user_calendars`), and OpenAPI 3.1 updates.
- **Privacy, Verification & Documentation:**
  - Updated `/privacy` disclosure and `.env.example`.
  - Added RBAC/MFA/schema/E2E verification tests in `admin-rbac.test.ts`, `global-calendar.test.ts`, and `e2e/phase1.spec.ts`.
  - Authored complete 12-document operational suite (`README.md`, `IMPLEMENTATION_PLAN.md`, `ADMIN_GUIDE.md`, `DATABASE_SCHEMA.md`, `EVENT_DATABASE_GUIDE.md`, `EVENT_IMPORT_GUIDE.md`, `CALENDAR_FEATURES.md`, `INTEGRATION_GUIDE.md`, `SECURITY_GUIDE.md`, `API_DOCUMENTATION.md`, `DEPLOYMENT_GUIDE.md`, `CHANGELOG.md`).

### Fixed
- Cached fallback portal config in `getPortalConfig()` so pre-migration deployments eliminate redundant remote DB retries per navigation.
- Fixed `/admin` middleware handling to return genuine HTTP `404` when `admin_portal_slug` differs from `"admin"`.
- Resolved all ESLint rules (`prefer-const`, `@next/next/no-html-link-for-pages`, unused imports/destructuring) across API routes and UI components.

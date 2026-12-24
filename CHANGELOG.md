# Changelog — IN NET Calendar

All changes below were built additively on top of existing IN NET Calendar functionality.

---

## [Global Calendar Intelligence Continuation & Runtime Completion] — 2026-12-23

### Added
- **Live Admin & Festival Theme Runtime Engine (`AppShell.tsx`, `ThemeSyncProvider.tsx`, `RegionPersonalizationPanel.tsx`):**
  - Connected `getUserPersonalizationBundle()` active theme & festival rule resolution into `(app)/layout.tsx` -> `AppShell` -> `ThemeSyncProvider`.
  - Sanitized and dynamically applied light/dark palette tokens (`--primary`, `--background`, `--card`, `--foreground`, `--border`, `--radius`, etc.) for all 23 built-in and custom Admin themes.
  - Added User Workspace Theme Preset selector (choose any Admin theme or keep Automatic Admin/Festival mode) plus signed-in **Privacy & Communication Consents** toggles (`announcements`, `analytics`, `location_device` reset) in `RegionPersonalizationPanel`.
- **Full Global Propagation Across Dashboard, Search, Calendar & Export:**
  - Extended `search()` and `getDailySummary()` (`src/lib/operations/planning.ts`) additively with `globalEvents` / `upcomingGlobalEvents`.
  - Updated `DashboardClient` (`Timeline` + `Upcoming 7d`) and `SearchWorkspace` to display personalized regional holidays & festivals alongside personal items.
  - Upgraded `CalendarWorkspace` global event polling to React Query (`refetchOnWindowFocus: true`) and added global event bookmarking + personal notes (`override_global_event`).
  - Added `?include_global=true` on `/api/export/ics` and an export option in `DeveloperAccessPanel`.
- **SEO Metadata Verification & Landing Performance (`src/app/page.tsx`, `src/app/layout.tsx`, `portal-config.ts`):**
  - Applied dynamic Google/Bing SEO verification meta tags and custom favicon via `generateMetadata()` in [src/app/page.tsx](src/app/page.tsx) while keeping root [src/app/layout.tsx](src/app/layout.tsx) non-blocking (`export const metadata`) and extending `portal-config.ts` cache TTL to 60s so `/login` renders with zero database latency.
- **Volume IV Encyclopedia & ISO 3166 Section W Integration (`volume4-parser.ts`, `volume4-geography.ts`, `geography-seed.ts`, `importer.ts`):**
  - Added verbatim [World_Calendar_Events_Encyclopedia_V4_NEW_CONTENT_ONLY.txt](supabase/seed/encyclopedia/World_Calendar_Events_Encyclopedia_V4_NEW_CONTENT_ONLY.txt) and [World_Calendar_Events_Encyclopedia_MASTER_README.txt](supabase/seed/encyclopedia/World_Calendar_Events_Encyclopedia_MASTER_README.txt).
  - Parsed Volume IV Sections `T` (UN/UNESCO Dec observances), `U1`–`U4` (`EVENT ID:` locality records, PNG cultural shows, India district festivals, and Panama `Herrera` boundary correction for `Festival Nacional del Manito Ocueño`), `U5` (international sports/arts/trade series), `U6` (2027 multi-faith cross-check appendix with sunset flags), and `V` (confirmed 2026/2027 editions: Vodun Days 2027, Taiwan Lantern Festival 2027, Yanshui Beehive 2027, Dak'Art 2026).
  - Parsed Section `W` strictly into geographic hierarchy tables (`251` countries covering all `249` ISO 3166-1 entries + `EU`/`XK`, `5,046` subdivisions deduplicated cleanly against short-code Indian states) without generating phantom Section `W`/`X`/`Y`/`Z` event rows.
  - Committed Volumes I–IV to live Supabase (`2,757` active events including `179` V4 records, `15,493` instances, `88` duplicates skipped, `0` failed, `globalCalendarVersion: 4`), with corrected Karlovy Vary title/key, `Documenta, Kassel` parent record, Palm Sunday–Easter Sunday Holy Week spans, and Unicode-safe geographic title casing.
- **Documentation & Testing Sync:**
  - Added [theme-and-propagation.test.ts](src/lib/__tests__/theme-and-propagation.test.ts) and expanded [global-calendar.test.ts](src/lib/__tests__/global-calendar.test.ts) for Volume IV (`82` total unit tests across 9 files).
  - Updated documentation suite to reflect Volume IV (`V1`–`V4`), 249-country/5,046-subdivision geography seeding, modular encyclopedia architecture, Tamil Nadu G.O. 708/2026 rules, security review fixes (`92aee9f`), and global paging fix (`4cc5ec8`).

---

## [Security Hardening, Modular Parser, TN G.O. 708/2026 & Live Rollout] (`01ffefb`..`4cc5ec8`)

### Added & Hardened
- Refactored encyclopedia pipeline into `encyclopedia-geo.ts`, `encyclopedia-text.ts`, `encyclopedia-types.ts`, and rewritten `encyclopedia-parser.ts` supporting V1/V2/V3 with Balinese, Pawukon, Tamil Masi, and **Tamil Nadu G.O. 708/2026** (24 E1 2026 holidays confirmed; Annual Closing of Accounts `RESTRICTED_BANK_ONLY` 2026-04-01).
- Hardened Admin MFA (server-signed TTL token, password re-auth on begin/disable, fail-closed verification, session token rotation, fail-closed maintenance check, password verify before status disclosure).
- Hardened API/product authorization (`src/lib/security/query.ts`, magic-byte upload inspection + 10 MB cap, booking 7-day horizon + workday bounds + overlap checks + rollback, RRULE/ICS DoS checks, scoped OAuth validation, paged global queries prior to geo filtering in `4cc5ec8`).
- Completed live rollout: migrations `0006`–`0011`, superadmin `innet-owner` + TOTP MFA, Vercel deploy (`https://in-net-calendar.vercel.app`), Gemini primary + Anthropic fallback, live import of `2,636` events and `15,224` instances (`0` failed, `85` duplicates skipped).

---

## [Initial Global Calendar Intelligence & Admin Control Centre Upgrade] — 2026-12-22

- Hidden Admin Control Centre (`/(hidden-admin)/[portalSlug]/*`), 22 Admin Sidebar modules, 4-tier RBAC, 21-type CMS (EN + Tamil), 23 built-in themes + festival scheduler, 13 Settings groups, 9 Calendar views, multi-calendars, sharing, RSVP, scheduling assistant, `/book/[slug]`, independent Google & Outlook Calendar sync, `/api/v1/*` extensions, 17 MCP tools, and 12-document suite.

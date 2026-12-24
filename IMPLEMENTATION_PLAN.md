# IN NET Calendar — Master Implementation Plan

This document summarizes the additive engineering architecture executed to upgrade **IN NET Calendar** while preserving all existing user workflows, tasks, reminders, AI planner features, integrations, public v1 APIs, and MCP compatibility.

---

## Architectural Guardrails

1. **Additive-Only Evolution:** Existing tables (`profiles`, `settings`, `categories`, `events`, `tasks`, `reminders`, `api_keys`, `agent_accounts`, `ai_conversations`, etc.), existing API paths (`/api/v1/tasks`, `/api/v1/events`, `/api/v1/reminders`, `/api/v1/calendar`, `/api/v1/search`, `/api/mcp`), and existing human/agent login flows were preserved intact and extended cleanly via additive columns (`0006`–`0011`) and new endpoints.
2. **Hard Separation of Concerns:**
   - Public site vs. Workspace (`/(app)/*`) vs. Hidden Admin Control Centre (`/(hidden-admin)/[portalSlug]/*`).
   - Admin identities (`public.admin_users`) remain strictly separated from user auth accounts (`auth.users` / `public.profiles`).
   - Global encyclopedia events (`calendar_events`, `calendar_event_instances`) are stored separately from user private events (`events`) and per-user overrides (`user_event_overrides`).
   - External calendar sync (`/api/calendar-sync/*`) is strictly separated from email notification connections (`/api/integrations/oauth/*`).
3. **Graceful Pre-Migration Fallbacks:** Core public routes (`/`, `/login`, `/blog`, `/faq`, `/contact`, `/robots.txt`, `/sitemap.xml`) and `getPortalConfig()` degrade safely to sensible defaults if database migrations `0006`–`0011` have not yet been applied remotely.

---

## Phased Delivery Record

| Phase | Scope | Key Modules & Artifacts |
| --- | --- | --- |
| **Phase 1 — Audit & Baseline Hardening** | Workspace audit, Next 15 type/cookie/upload baseline, EN/TA i18n runtime | `src/lib/i18n/dictionaries.ts`, `src/lib/i18n/useLanguage.ts`, `next.config.ts` |
| **Phase 2 — Additive Schema Extensions** | 6 additive SQL migrations, TypeScript `Database` bindings, Zod schemas | `supabase/migrations/0006`–`0011`, `src/types/database.ts`, `src/lib/schemas/*` |
| **Phase 3 — Hidden Admin Foundation** | Stealth portal routing (`/admin` -> HTTP 404), HMAC session + MFA, 4-tier RBAC | `src/lib/admin/{permissions,portal-config,auth,page-guard}.ts`, `src/lib/supabase/middleware.ts`, `src/app/api/admin/auth/*` |
| **Phase 4 — 22 Admin Modules & Public CMS** | Full admin UI & APIs + Public landing, Blog, FAQ, Contact, Custom Pages, SEO sitemaps, Maintenance mode | `src/components/admin/*`, `src/app/(hidden-admin)/[portalSlug]/(protected)/*`, `src/app/{page,blog,faq,contact,p,maintenance,robots,sitemap}*`, `src/app/api/storage/upload` |
| **Phase 5 — Encyclopedia V1–V4 & Date Systems** | Structured parser for Volumes I–IV (`V1`–`V4` + ISO Section `W`), Kallakurichi & Panama Herrera fixes, multi-calendar date computation, verification workflow | `supabase/seed/encyclopedia/*`, `src/lib/global-calendar/{date-systems,geography-seed,encyclopedia-parser,volume4-parser,volume4-geography,importer,verification}.ts`, `src/app/api/admin/{global-events,geography}/*` |
| **Phase 6 — Geographic Personalization** | Location onboarding, optional explicit-consent geolocation, travel destinations, 11 layers | `src/lib/global-calendar/personalization.ts`, `src/components/onboarding/ProfileCaptureForm.tsx`, `src/components/settings/RegionPersonalizationPanel.tsx`, `src/app/api/{geography,personalization,global-events}/*` |
| **Phase 7 — Google/Outlook Calendar Parity** | 9 views, multi-calendars, sharing, RSVP, scheduling assistant, booking links, templates, ICS import, NLP, future series split | `src/components/calendar/{CalendarWorkspace,CalendarCell,EventModal,CalendarParityPanels}.tsx`, `src/lib/operations/events.ts`, `src/app/api/{calendars,scheduling,public/book,calendar/import-ics}/*`, `src/app/book/[slug]` |
| **Phase 8 — Google & Outlook Calendar Sync** | Independent OAuth connect, incremental token sync, cron runner, conflict/loop protection | `src/lib/calendar-sync/*`, `src/app/api/calendar-sync/*`, `src/app/api/cron/calendar-sync`, `src/components/integrations/ExternalCalendarSyncPanel.tsx` |
| **Phase 9 — AI Intelligence, API v1 & MCP** | Regional AI tools, verified Admin KB lookup, unanswered logging, 6 v1 endpoints, 2 MCP tools, synced OpenAPI 3.1 | `src/lib/ai/tools.ts`, `src/app/api/chat/route.ts`, `src/app/api/v1/{global-events,countries,regions,recommendations,free-busy,calendars}/*`, `src/app/api/mcp/route.ts` |
| **Phase 10 — Privacy, Verification & Docs** | Privacy policy updates, env template, RBAC + calendar tests, E2E checks, 12 docs | `src/app/privacy/page.tsx`, `.env.example`, `src/lib/__tests__/{admin-rbac,global-calendar}.test.ts`, `e2e/phase1.spec.ts`, root Markdown suite |

---

## Live Deployment & Verification Status

1. Migrations `0006` through `0011` applied cleanly in live Supabase Postgres and verified via service-role REST checks.
2. Initial `superadmin` (`innet-owner`) created and enrolled with live RFC 6238 TOTP MFA.
3. Live encyclopedia import executed cleanly (`2,756` canonical events imported across Volumes I–IV: `120` net new + `2,636` updated/enriched; `15,493` annual instances computed; `88` duplicates skipped; `0` failed; `183` unscheduled/multi-year series retained cleanly for manual review) alongside `251` countries (`249` ISO 3166-1 + `EU`/`XK`), `5,046` ISO administrative regions, and `38` Tamil Nadu districts.
4. Live Google Gemini (`GOOGLE_GENERATIVE_AI_API_KEY` + Anthropic fallback), Gmail OAuth, Telegram bot, inbound WhatsApp webhook, and Vercel production deployment verified.
5. Remaining optional external configuration per operator preference: registering Microsoft Entra ID OAuth keys (`MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET`) when ready to enable live Outlook Calendar OAuth sync in production, and setting a standalone `INTEGRATION_ENCRYPTION_KEY` if rotating encryption secrets.

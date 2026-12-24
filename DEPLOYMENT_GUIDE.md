# Deployment & Verification Runbook

This guide covers safe deployment of **IN NET Calendar** without disrupting live user data.

---

## 1. Prerequisites

- **Node.js:** `>=20.9.0`
- **Supabase Project:** Auth + Postgres + Storage enabled
- **Hosting:** Vercel (recommended) or Node server (`next start`)

---

## 2. Environment Variables (`.env.local` / Vercel Settings)

Reference [`.env.example`](./.env.example). Never commit `.env.local` or expose secret values in frontend variables (`NEXT_PUBLIC_*`).

| Group | Variables | Notes |
| --- | --- | --- |
| **Core Supabase** | `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Core auth, DB, and server admin client |
| **Admin Portal & Security** | `ADMIN_PORTAL_SLUG`, `ADMIN_SESSION_SECRET`, `INTEGRATION_ENCRYPTION_KEY` | Keep `ADMIN_PORTAL_SLUG` & `ADMIN_SESSION_SECRET` (32+ chars) secret |
| **AI Assistant** | `GOOGLE_GENERATIVE_AI_API_KEY`, `ANTHROPIC_API_KEY` | Gemini primary, Anthropic fallback |
| **Push, Email & Cron** | `CRON_SECRET`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `RESEND_API_KEY`, `EMAIL_FROM` | Reminder delivery & cron auth |
| **Google OAuth** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Register BOTH `/api/integrations/oauth/gmail/callback` and `/api/calendar-sync/oauth/google/callback` |
| **Microsoft OAuth** | `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` | Register BOTH `/api/integrations/oauth/outlook/callback` and `/api/calendar-sync/oauth/outlook/callback` |
| **Optional Providers** | `CALENDARIFIC_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | External holiday verification, distributed rate limit, monitoring |

---

## 3. Supabase Database Migration Sequence

Run all migrations in order in Supabase SQL Editor (or `supabase db push`). Migrations `0006`–`0011` are additive (`IF NOT EXISTS`, safe column additions):

1. `0001_initial_schema.sql`
2. `0002_security_hardening.sql`
3. `0003_phases_2_to_10_extensions.sql`
4. `0005_role_table_grants.sql`
5. `0004_pg_cron_schedules.sql` *(requires `pg_cron` + `pg_net` if used)*
6. `0006_admin_rbac_and_security.sql`
7. `0007_cms_themes_enquiries_analytics.sql`
8. `0008_geography_and_global_events.sql`
9. `0009_user_personalization_and_monitoring.sql`
10. `0010_multi_calendar_sharing_rsvp_and_sync.sql`
11. `0011_storage_buckets_and_policies.sql`

---

## 4. Production Rollout Checklist

For live Supabase + Vercel deployments:
1. Apply migrations `0001`–`0011` in Supabase SQL Editor *(completed for live deployment)*.
2. Insert your owner account into `public.admin_users` (see SQL in [ADMIN_GUIDE.md](./ADMIN_GUIDE.md)) and enroll TOTP MFA + store backup recovery codes offline *(completed for `innet-owner`)*.
3. Visit `/<ADMIN_PORTAL_SLUG>/login` (configured via `ADMIN_PORTAL_SLUG`), open **Global Events & Festivals**, click **Dry Run Preview**, then **Approve & Import Batch** to populate Postgres with Encyclopedia V1 + V2 + V3 records *(live rollout verified at 2,636 events / 15,224 instances / 0 failed)*.
4. Register Google OAuth callback URIs (both `/api/integrations/oauth/gmail/callback` and `/api/calendar-sync/oauth/google/callback`) and optional Microsoft OAuth callback URIs (`/api/integrations/oauth/outlook/callback` and `/api/calendar-sync/oauth/outlook/callback`) in your provider consoles.
5. Set optional `INTEGRATION_ENCRYPTION_KEY` if rotating away from fallback key derivation.

---

## 5. Cron Scheduling (Vercel / External Scheduler)

Configure authenticated cron triggers sending `Authorization: Bearer <CRON_SECRET>`:

- `/api/cron/reminders` — Dispatch push/email/webhook reminders
- `/api/cron/calendar-sync` — Periodic background sync for Google & Microsoft Outlook connections

---

## 6. Verification Suite Commands

Run these checks locally before any push or production release:

```powershell
npm.cmd run typecheck   # tsc --noEmit
npm.cmd run lint        # next lint
npm.cmd run test        # Vitest suite (admin RBAC, calendar engine, AI, API security, integrations)
npm.cmd run build       # Production Next.js + Serwist service worker build
npm.cmd run test:e2e    # Playwright end-to-end suite against `next start -p 3100`
```

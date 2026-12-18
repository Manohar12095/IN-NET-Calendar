# IN NET Calendar

**AI-connected personal planning platform — powered by IN NET CREATIONS**

Contact: `innetcreations@gmail.com`  
Repository: `https://github.com/Manohar12095/IN-NET-Calendar`

---

## Implemented Architecture (Phases 1–10)

- **Foundation & Auth (Phase 1):** Email/password, Google OAuth, password reset, onboarding timezone/preferences setup, collapsible dark/light workspace shell, 3D Spline greeting scenes (lazy-loaded on desktop & mobile via the lightweight WebGL viewer, high-DPI render resolution capped on phones, skipped on `prefers-reduced-motion` and Data Saver, cached by the service worker after first visit).
- **Tasks Core (Phase 2):** Dynamic urgency engine (`emergency`, `high`, `medium`, `low`), recurring tasks (`RRULE`), categories, carry-forward counts, 30-day soft-delete Trash + Restore.
- **Full Calendar & Events (Phase 3):** Month, Week, Day, and Agenda views with RRULE series vs. single-occurrence editing, overlapping conflict highlights, and color coding.
- **Today View & Nightly Carry-Forward (Phase 4):** Dedicated daily focus queue, overdue triage, and Supabase Edge Function `nightly-carry-forward` (scheduled via `pg_cron`).
- **Reminders & Notifications (Phase 5):** Push (VAPID), Email (Resend + React Email), and In-App notification center with quiet hours / snooze support.
- **Search & `Ctrl/⌘+K` Command Omnibox (Phase 6):** Local deterministic natural-language parser (`chrono-node` + `@time`, `!urgency`, `#category`, recurrence), saved filters, and cross-workspace search.
- **AI Chat Assistant (Phase 7):** Claude planning drawer (`Ctrl/⌘+J`) backed by shared planning operations, confirmation cards for updates/deletes unless `ai_auto_apply` is enabled, instant one-click Undo, and persistent threads.
- **Public REST API & Remote MCP Server (Phase 8):** Argon2id (`@node-rs/argon2`) scoped Bearer API keys (`innet_sk_...`), `Idempotency-Key` support, single-use agent access links, unlinked-agent `403` enforcement, OpenAPI spec (`/api/v1/openapi.json`), interactive `/docs`, and Streamable HTTP MCP server (`/api/mcp`).
- **Personalization & Robot Companion (Phase 9):** Accent colors, interface density, custom urgency rules, widget toggle/reordering, account controls, guided tour, and quick-action 3D mascot.
- **Interop, Analytics, PWA & Error Monitoring (Phase 10):** JSON backup, `.ics` export/import & live subscribe feed, AI timetable screenshot extraction, Recharts analytics, Serwist offline PWA (`sw.ts`), and conditional Sentry integration.

---

## Setup & Deployment Guide

### 1. Environment Variables
Copy `.env.example` to `.env.local` (or set variables in Vercel Project Settings):

- **Required Core (Supabase):**
  - `NEXT_PUBLIC_SITE_URL` (`http://localhost:3000` locally or `https://your-app.vercel.app`)
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
  - `SUPABASE_SECRET_KEY` (required for `/api/v1/*`, `/api/mcp`, agent linking, `/api/feed/ics`, `/api/cron/reminders`, and account deletion)
- **Optional Feature Keys (gracefully gated when omitted):**
  - `ANTHROPIC_API_KEY` (AI chat drawer, LLM quick-add fallback, AI timetable vision import)
  - `CRON_SECRET` (secures `/api/cron/reminders` webhook)
  - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (Web Push notifications)
  - `RESEND_API_KEY`, `EMAIL_FROM` (email reminders)
  - `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (distributed public API rate limiting; falls back to local sliding-window limiter)
  - `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` (Sentry error monitoring)
  - `INTEGRATION_ENCRYPTION_KEY` (dedicated AES-256-GCM key for stored integration credentials; falls back to `SUPABASE_SECRET_KEY` if omitted)
  - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (Gmail OAuth: send reminders + import unread `INNET`-subject emails as tasks)
  - `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` (Outlook / Microsoft 365 OAuth: send reminders + import unread `INNET`-subject emails as tasks)

### 2. Database Migrations & Edge Functions (Supabase)
Apply all migrations in order to your Supabase Postgres database:
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_security_hardening.sql`
3. `supabase/migrations/0003_phases_2_to_10_extensions.sql`
4. `supabase/migrations/0005_role_table_grants.sql` *(ensures `authenticated` and `service_role` PostgreSQL table privileges match RLS rules)*
5. `supabase/migrations/0004_pg_cron_schedules.sql` *(requires `pg_cron` + `pg_net` enabled cleanly with Vault/URL configuration)*

Deploy Supabase Edge Functions if using hosted nightly carry-forward & push dispatch:
- `supabase/functions/nightly-carry-forward/index.ts`
- `supabase/functions/dispatch-reminders/index.ts`

### 3. Supabase Auth Configuration
In Supabase Dashboard → **Authentication → URL Configuration**:
- Set **Site URL** to `http://localhost:3000` (or your Vercel production URL)
- Add redirect URLs:
  - `http://localhost:3000/auth/callback` (and `https://your-app.vercel.app/auth/callback`)
  - `http://localhost:3000/auth/confirm` (and `https://your-app.vercel.app/auth/confirm`)

### 4. Quick Launch & GitHub Push (Windows)
- Double-click `start-in-net-calendar.bat` (or pass `dev`, `start`, `prod`, `check`, `e2e`, `env`, or `push`):
  - `[1]` Start Dev Server + auto-open browser once ready (`http://localhost:3000`, falls back to `3001` if busy)
  - `[2]` Quick-start existing production build (instant local PWA test)
  - `[3]` Rebuild & start production server
  - `[4]` Run `test`, `typecheck`, and `lint`
  - `[5]` Build & run Playwright E2E tests
  - `[6]` Edit `.env.local` in Notepad
  - `[7]` Push local changes to GitHub (`push.bat`)
- Double-click `push.bat` (blocks `.env.local` and `.env.vercel` from ever being committed)

### 5. Integrations Hub (Telegram, WhatsApp, Gmail, Outlook, Slack, Discord, Future Projects)

Open **Integrations** in the sidebar (`/integrations`). All connection state and encrypted credentials are stored inside your existing `settings.ai_auto_apply.__integrationHub` JSONB key — no extra database migration is required.

- **Telegram (two-way bot):** Create a bot with `@BotFather`, paste its token in Integrations. The webhook `…/api/integrations/telegram/webhook/<connectionId>` is registered automatically (with a per-connection secret header). Generate a link code and send `/start CODE` or `link CODE` to the bot. After linking, chat commands work: quick-add text, `remind me to …`, `event … at 3pm`, `today`, `tasks`, `agenda`, `done 2`, `delete 2`, `search …`, `help`. Due reminders are delivered to the linked chat.
- **WhatsApp (Cloud API):** Paste your Phone number ID, permanent access token, and Meta app secret. Copy the Callback URL (`…/api/integrations/whatsapp/webhook/<connectionId>`) and Verify token into Meta → WhatsApp → Configuration, subscribe to `messages`, then link your number by sending `link CODE` from WhatsApp. Inbound webhooks are verified with `X-Hub-Signature-256`.
- **Gmail / Outlook:** Set the OAuth env vars above, add the redirect URI `<NEXT_PUBLIC_SITE_URL>/api/integrations/oauth/<gmail|outlook>/callback` in Google Cloud / Microsoft Entra, then click **Connect**. You can send test emails, receive email-channel reminders, and sync unread emails whose subject contains `INNET` into tasks.
- **Slack / Discord:** Paste an incoming webhook URL to receive due reminder notifications in a channel.
- **Custom webhook / automation:** Point any public HTTPS endpoint (n8n, Make, Home Assistant, ntfy bridge, custom server) at the webhook. Requests are signed with `X-INNET-Signature: sha256=HMAC_SHA256(secret, "${timestamp}.${body}")`, `X-INNET-Timestamp` and `X-INNET-Event`.
- **Future projects:** Under **Projects & Webhooks**, click **Connect a project** to generate a scoped API key (`innet_sk_…`), an inbound webhook URL (`/api/inbound/<userId>/<token>`), and outbound webhooks subscribed to task/event/reminder events. Inbound accepts either natural language (`{"text":"Pay rent tomorrow at 9am"}`) or structured actions (`create_task`, `create_event`, `create_reminder`, `complete_task`, `delete_task`, `list_tasks`, `today`, `agenda`, `search`, `ping`). Tokens and keys can be rotated or revoked at any time from the project card.
- **Security:** Credentials are encrypted with AES-256-GCM (`v1.` format). Link codes are 8 characters, stored hashed, valid for 15 minutes, single-use. Outbound webhook destinations reject localhost/private IPs. Public inbound routes are rate limited and never require a browser session; management routes always require your signed-in session.

### 6. Manual Verification Commands
*(On Windows PowerShell, use `npm.cmd` / `npx.cmd`.)*

```powershell
npm.cmd install
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test
npm.cmd run build
npm.cmd run test:e2e
```

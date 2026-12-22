# External Integrations & Calendar Synchronization Guide

IN NET Calendar maintains **strict separation** between notification/email integrations (`/api/integrations/*`) and bi-directional external calendar synchronization (`/api/calendar-sync/*`). Enabling or disconnecting one does not disrupt the other.

---

## 1. Google Calendar Sync (Independent OAuth)

- **Start Flow:** `/api/calendar-sync/oauth/google/start`
- **Callback URI:** `<NEXT_PUBLIC_SITE_URL>/api/calendar-sync/oauth/google/callback`
- **Scopes & Permissions:** Least-privilege Google Calendar API v3 scopes (`calendar.events`, `calendar.readonly`, `userinfo.email`) to list calendars, read/create/update/delete events, fetch FreeBusy schedules, and support incremental `syncToken` delta polling.
- **Google Cloud Console Setup:**
  1. Enable **Google Calendar API** in Google Cloud Console.
  2. Add `<NEXT_PUBLIC_SITE_URL>/api/calendar-sync/oauth/google/callback` to your OAuth 2.0 Web Client's **Authorized redirect URIs** alongside the existing Gmail redirect URI (`/api/integrations/oauth/gmail/callback`).
  3. Provide `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in environment variables.

---

## 2. Microsoft Outlook Calendar Sync (Independent OAuth)

- **Start Flow:** `/api/calendar-sync/oauth/outlook/start`
- **Callback URI:** `<NEXT_PUBLIC_SITE_URL>/api/calendar-sync/oauth/outlook/callback`
- **Microsoft Graph Capabilities:** Uses Graph Calendar APIs (`/me/calendars`, `/me/calendarView/delta`, `/me/events`, `getSchedule`) with incremental delta links.
- **Microsoft Entra ID Setup:**
  1. Register `<NEXT_PUBLIC_SITE_URL>/api/calendar-sync/oauth/outlook/callback` under **Authentication → Web Redirect URIs**.
  2. Grant delegated permissions `Calendars.ReadWrite`, `User.Read`, `offline_access`.
  3. Set `MICROSOFT_CLIENT_ID` and `MICROSOFT_CLIENT_SECRET`.

---

## 3. Loop Prevention, Ownership & Sync State

Implemented in `src/lib/calendar-sync/sync-runner.ts`:

- Every synced event stores `source_provider` (`local`, `google`, or `outlook`) and `source_external_id` alongside `external_event_mappings` (local event ID, external event ID, remote `etag`, last synced checksum).
- Unchanged remote ETags or matching local hashes are skipped immediately to eliminate infinite sync loops and duplicate copies.
- Sync job logs (`calendar_sync_jobs`, `calendar_sync_logs`) record pulled count, pushed count, error messages, and timestamps visible under **Integrations → Calendar Sync** and **Admin → Integrations**.
- Background synchronization runs safely via `GET/POST /api/cron/calendar-sync` protected by `CRON_SECRET`.
- Disconnecting an external connection (`/api/calendar-sync/connections`) revokes active usage and removes encrypted refresh/access credentials (`AES-256-GCM`).

---

## 4. Preserved Messaging, Email & Project Webhook Integrations

All pre-existing Integrations Hub workflows remain untouched:

- **Gmail & Outlook Email Notifications / `INNET` Task Import:** `/api/integrations/oauth/<provider>/start` and `callback`
- **Telegram Two-Way Bot:** `/api/integrations/telegram/webhook/<connectionId>` (per-connection secret token)
- **WhatsApp Cloud API:** `/api/integrations/whatsapp/webhook/<connectionId>` (`X-Hub-Signature-256` HMAC verification)
- **Slack & Discord:** Incoming channel webhook notifications
- **Custom & Future Project Webhooks:** Scoped keys (`innet_sk_...`), signed outbound deliveries (`X-INNET-Signature: sha256=...`), SSRF-checked HTTPS destinations, and inbound webhooks (`/api/inbound/[userId]/[token]`)

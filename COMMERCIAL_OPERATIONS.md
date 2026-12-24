# IN NET Calendar — Operations Runbook (Free Service)

This runbook covers the operational, security and compliance tasks required to run IN NET Calendar. Keep it with the other operational guides (`DEPLOYMENT_GUIDE.md`, `SECURITY_GUIDE.md`, `ADMIN_GUIDE.md`).

## 1. Service model & plans

IN NET Calendar is offered as a **single free plan** (₹0, no card required, no paid tiers):

- Single source of truth: `FREE_PLAN` and `COMMERCIAL_PLANS` in `src/lib/commercial/plans.ts`.
- Public pricing (`/pricing`), contact (`/contact`), footer and settings copy all describe the free plan only.
- There is no checkout, invoice, GST billing or plan activation flow. Do not add paid-plan copy to any page without first completing section 8 below.
- Signup terms acceptance is recorded in Supabase user metadata (`terms_accepted`, `terms_accepted_at`, `terms_version`, `privacy_version`) for email signups. Google OAuth signups show the acceptance notice and appear as "not recorded" in admin user detail.
- Admin portal → Users shows each user's policy acceptance and `Plan: Free`.

## 2. Production environment variables

Vercel Production should contain:

| Purpose | Variables |
| --- | --- |
| Supabase | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` |
| Site | `NEXT_PUBLIC_SITE_URL` (e.g. `https://in-net-calendar.vercel.app`), optional custom domain |
| Cron | `CRON_SECRET` |
| Admin portal | `ADMIN_PORTAL_SLUG`, `ADMIN_SESSION_SECRET` |
| AI | `GOOGLE_GENERATIVE_AI_API_KEY` (Gemini live), optional `ANTHROPIC_API_KEY` |
| Google OAuth | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Distributed rate limiting | `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL`/`KV_REST_API_TOKEN`) |
| Error monitoring | `SENTRY_DSN` (and optionally `NEXT_PUBLIC_SENTRY_DSN`) |
| Email reminders & enquiry replies | `RESEND_API_KEY`, `EMAIL_FROM` (reminders), `RESEND_FROM_EMAIL` (enquiry replies; verified domain) |
| Browser push | `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` |
| Integration encryption | `INTEGRATION_ENCRYPTION_KEY` (already set; never rotate without re-encrypting stored connection secrets) |
| Outlook | `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` (pending user Entra app) |
| Holiday data | `CALENDARIFIC_API_KEY` (optional) |

Verify configuration at `/status` and `/api/health`: `checks.database` should be `ok`, `checks.rateLimiting` should be `upstash` once provisioned, and `checks.errorMonitoring` should be `enabled` once Sentry is configured.

## 3. Distributed rate limiting

- All public, auth, admin, API-key and webhook routes call `checkRateLimit()` in `src/lib/security/distributed-rate-limit.ts`.
- With Upstash configured, limits use shared Redis sliding windows (`innet_rl` prefix). Without it, the app falls back to a bounded process-local limiter (still protective but not shared across serverless instances).
- **Provisioning:** create an Upstash Redis database (any region close to `iad1` or your Vercel region), copy the REST URL and token into Vercel Production env vars, redeploy, then confirm `/api/health` shows `"rateLimiting": "upstash"`.
- Upstash calls have a 1.5s timeout and fall back to the in-memory limiter if Redis is unreachable.
- To adjust a specific route limit, update the limit/window arguments at the route call site (for example admin login `12/min`, admin MFA `15/min`, enquiries `6/min`, public booking `10/min`).

## 4. Monitoring & alerting

1. **Error monitoring (Sentry):** create a Node.js/Next.js project in Sentry, set `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` in Vercel Production, redeploy, trigger a test error or confirm a transaction appears. Configure Sentry alert rules: new issue, error spike (>10 events in 5 minutes), and any `fatal` event → email/Slack.
2. **Uptime & health checks:** add an external uptime monitor (Better Stack, UptimeRobot, Vercel Monitoring, etc.) for:
   - `GET https://<domain>/api/health` — alert when HTTP status ≠ 200 or body `status` ≠ `"operational"`.
   - `GET https://<domain>/` — basic availability.
   - `/api/health` performs a lightweight Supabase read and returns 503 on database errors.
3. **Database alerts:** in Supabase dashboard enable alerts for database CPU, disk usage (>80%), connection saturation, and failed backups. Set a billing/usage alert.
4. **Vercel alerts:** enable deployment failure notifications, function error/latency alerts, and spend management notifications.
5. **Log review:** review Vercel runtime logs for 5xx spikes after each deploy. Never log tokens, passwords or personal data.
6. **Public status page:** `/status` renders the live health check; it is a signal, not an SLA report. During a confirmed incident, update customer communication via the support email.

### Incident response outline

- **T+0 triage:** confirm scope (app, database, auth, AI, integrations), assign incident lead, open a timeline doc.
- **Containment:** if credentials are exposed, rotate Supabase service key, admin session secret, OAuth secrets, `INTEGRATION_ENCRYPTION_KEY` (requires re-encrypting connection secrets), and invalidate admin sessions.
- **Communication:** update affected users at the support email and, where legally required (e.g. personal data breach under DPDP Act), notify the Data Protection Board of India and affected users without undue delay.
- **Recovery:** see backups below.
- **Post-incident:** write a blameless review within 5 business days with corrective actions and owners.

## 5. Backups & disaster recovery

- **Primary datastore:** Supabase Postgres. Enable Point-in-Time Recovery (PITR) or daily backups on the Supabase plan in use. Document the current retention window in the ops log.
- **Recovery targets (recommended):** RPO ≤ 24 hours (≤ 5 minutes with PITR); RTO ≤ 4 hours for database restore using a Supabase branch/restore.
- **Quarterly restore drill:** restore the latest backup to a new Supabase project/branch, point a preview deployment at it, verify login, events/tasks counts and RLS, then delete the drill project. Record date, backup age and result.
- **Vercel & env config:** keep `.env.example` current; store production secrets in a password manager accessible to the owner. Source code is in GitHub; database schema is in `supabase/migrations` and can be replayed onto a fresh project.
- **Integration secrets:** encrypted in `external_calendar_connections` / integration hub using `INTEGRATION_ENCRYPTION_KEY`. Without that exact key, stored tokens cannot be decrypted and users must reconnect integrations. Back up the key in the password manager.
- **Storage buckets:** if user attachments are enabled, confirm Supabase Storage backups/retention.
- **Static assets & CMS:** CMS content lives in Supabase; uploads (if any) in Supabase Storage.

## 6. Email deliverability

- **Transactional/auth email (Supabase Auth):** configure custom SMTP (e.g. Resend) in Supabase Auth settings using a verified sending domain; set the sender name to `IN NET Calendar` and a monitored reply-to/from address (avoid a personal Gmail address as the From address).
- **DNS authentication:** add SPF, DKIM and a DMARC record (`p=none` to start, move to `p=quarantine`/`reject` after monitoring) for the sending domain. Verify with a DNS checker and send test emails to Gmail, Outlook and Yahoo.
- **Reminder & reply email integration (Resend):** verify the domain in Resend, then set `RESEND_API_KEY`, `EMAIL_FROM` (reminders dispatcher) and `RESEND_FROM_EMAIL` (admin enquiry replies; falls back to portal config `formsEmail.fromEmail`). Send a test reminder and a test enquiry reply to both a Gmail and an Outlook address.
- **Bounce/complaint handling:** monitor the Resend dashboard and Supabase Auth logs; remove hard-bounced addresses from reminder sends. The support mailbox `innetcreations@gmail.com` remains the human contact; when a custom domain is acquired, switch legal/contact pages to a domain address and add forwarding.
- **Abuse controls:** enquiry form has honeypot + rate limits; reminders to connected Gmail/Outlook accounts must follow provider policies and user consent.

## 7. Cost controls

Even as a free service, third-party usage must stay bounded:

- **Vercel:** use a plan with spend management enabled (pause or alert at a monthly cap). Keep preview deployments limited; rate limits protect public routes.
- **Supabase:** set a monthly spend cap / usage alerts; monitor database size, egress and MAU. The global calendar dataset is large but read-mostly; avoid full-table scans in new admin queries.
- **Upstash Redis:** each rate-limited request uses one command; a free/usage-capped Redis plan is sufficient initially. Alert at 70–80% of monthly commands.
- **AI providers:** Gemini usage is the largest variable cost. Set Google AI Studio billing budgets/alerts, keep rate limits on AI routes, enforce fair-use quotas noted on `/pricing`, and monitor token usage by feature. Anthropic fallback is optional—leave unset unless needed.
- **Error monitoring:** Sentry free tier with sampling; avoid sending PII to Sentry.
- **Email:** Resend has a free/low-cost tier; cap bounces/complaints.

## 8. If paid features are introduced later

IN NET Calendar currently has no paid plans and collects no payments. If optional paid features are ever introduced, complete all of the following **before** enabling any charge:

1. Update `src/lib/commercial/plans.ts`, `/pricing`, `/terms`, `/privacy`, `/refund-policy`, `/support`, `/contact`, footer, homepage and settings copy together; bump `LEGAL_VERSION` / `LEGAL_LAST_UPDATED` in `src/lib/commercial/legal.ts`.
2. Decide merchant of record, payment provider (e.g. Razorpay for India + GST invoicing, or Stripe/Paddle for international), currencies, tax/GST treatment and invoice numbering.
3. Store provider keys only in Vercel Production env; never in git or client bundles.
4. Create checkout/order APIs (authenticated) that compute prices server-side — never trust client-sent amounts.
5. Verify webhook signatures in a route using the raw request body; make handlers idempotent (store processed event IDs).
6. Store entitlements in tamper-resistant server-side storage (e.g. Supabase Auth `app_metadata` or a server-only table) and enforce them server-side; audit every change.
7. Handle renewals: billing cycle, renewal date, grace period, dunning emails, downgrade on expiry/failed payment.
8. Publish cancellation/refund terms (including any money-back window) before launch; handle GST credit notes where applicable.
9. Add end-to-end tests with provider test mode: success, failure, duplicate webhook, refund, cancellation.
10. Complete a security review of payment routes (same-origin, rate limiting, auth, least-privilege keys, no card data on our servers).

## 9. Legal & policy configuration

- Operator: **IN NET CREATIONS**, India. Public contact: `innetcreations@gmail.com`. No registered street address or GSTIN is published yet; add when available.
- Governing law: India; exclusive forum: courts in Tamil Nadu, India, subject to mandatory consumer protections.
- Current pricing: single Free plan, ₹0, no payment collected. The Refund & Cancellation Policy states the free-service position and how future paid features would be handled.
- Support: Mon–Fri 10:00–18:00 IST excluding Indian public holidays; Free plan first-response target 2 business days; best-effort availability unless a signed order form states otherwise.
- Policy version: `LEGAL_VERSION = "2026-12-24"`. Bump it in `src/lib/commercial/legal.ts` whenever Terms/Privacy/Cookie/Acceptable Use/Refund material changes, and update the "Last updated" date shown on pages.
- Legal pages are drafted for readiness but **not a substitute for advice from an Indian advocate or chartered accountant**. Have counsel review before scaling or before introducing paid features.

## 10. Remaining owner actions

- [ ] Provision Upstash Redis and add REST URL/token to Vercel env; redeploy and confirm `/api/health` rateLimiting = `upstash`.
- [ ] Provision Sentry DSN; redeploy and confirm `/api/health` errorMonitoring = `enabled`; configure alert rules.
- [ ] Set up an external uptime monitor on `/api/health` and `/`.
- [ ] Configure Supabase custom SMTP + Resend/domain SPF, DKIM, DMARC; test signup and reset emails.
- [ ] Enable/verify Supabase PITR or backups and run a restore drill; record RPO/RTO.
- [ ] Confirm legal review (jurisdiction, free-service wording, privacy policy) and add registered business address if available.
- [ ] Provide Entra app client ID/secret for Outlook email + calendar; complete Meta business verification for WhatsApp outbound; connect external Google Calendar if desired.
- [ ] Push to GitHub and deploy (owner confirmation required before any deploy).

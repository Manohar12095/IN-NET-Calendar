# IN NET Calendar

**AI-connected personal planning platform — powered by IN NET CREATIONS**

> Plan your day, manage tasks and events, beat deadlines with automatic urgency, and let your own AI assistant (or trusted external agents) help safely.

- **Live app:** https://in-net-calendar.vercel.app
- **Repository:** https://github.com/Manohar12095/IN-NET-Calendar
- **Contact:** innetcreations@gmail.com
- **Creator:** Manohar

---

## Table of Contents

1. [What is IN NET Calendar?](#1-what-is-in-net-calendar)
2. [Why it is useful for people](#2-why-it-is-useful-for-people)
3. [How the website works](#3-how-the-website-works)
4. [Complete user guide — how to use it](#4-complete-user-guide--how-to-use-it)
5. [Keyboard shortcuts](#5-keyboard-shortcuts)
6. [FAQ & troubleshooting](#6-faq--troubleshooting)
7. [Implemented architecture (Phases 1–10)](#7-implemented-architecture-phases-110)
8. [Setup & deployment guide (developers)](#8-setup--deployment-guide-developers)
9. [Manual verification commands](#9-manual-verification-commands)

---

## 1. What is IN NET Calendar?

**IN NET Calendar** is a personal planning website that brings together everything you need to stay on top of your day in one place:

- **Tasks** with deadlines, priorities, categories, subtasks, recurring schedules, and reminders.
- **A full calendar** (Month, Week, Day, Agenda) for events and recurring event series.
- **A focused "Today" view** that shows what matters now and carries unfinished work forward each night.
- **A dynamic urgency engine** that automatically raises a task's priority as its deadline approaches.
- **An AI planning assistant** (Claude) that can look at your workload, prioritize your day, and make changes with your confirmation.
- **Safe connections to other apps** — Telegram, WhatsApp, Slack, Discord, Gmail, Outlook, custom webhooks/projects, a public REST API, and a Remote MCP server for AI agents.
- **A modern, installable web app** with dark/light themes, 3D scenes on desktop and mobile, offline support, and notifications.

Think of it as **your personal command center for time**: instead of scattering notes across sticky pads, chat messages, and four different apps, you capture everything in one place and let IN NET Calendar tell you what to do next.

**Who is it for?**

- **Students** juggling classes, assignments, exams, and project deadlines.
- **Working professionals** managing meetings, deliverables, follow-ups, and personal errands.
- **Freelancers & creators** tracking multiple clients, projects, and reminders.
- **Anyone who feels busy but disorganized** and wants a system that automatically highlights what is urgent before it becomes an emergency.
- **AI power users** who want ChatGPT/Claude/other agents to plan with them safely through scoped keys and MCP.

---

## 2. Why it is useful for people

| Problem people face | How IN NET Calendar helps |
| --- | --- |
| Deadlines sneak up and suddenly everything is "urgent" | **Dynamic urgency** automatically moves tasks from Low → Medium → High → Emergency based on hours left, overdue status, importance, and how many times a task was carried forward or postponed. |
| Too many apps for tasks, calendar, reminders, and notes | **One connected workspace**: tasks, events, reminders, calendar, search, analytics, and AI chat all share the same data. |
| You keep postponing the same task | **Carry-forward tracking** and deferral counts make repeated postponements visibly more urgent. |
| Writing tasks takes too long | **Natural-language quick-add** (`Submit physics lab tomorrow @5pm !high #Study`) parses dates, times, urgency, category, and recurrence instantly in the browser. |
| You miss reminders | **In-app notification center**, **browser push notifications**, **email reminders**, plus **Telegram/WhatsApp/Slack/Discord** delivery, with quiet hours and snooze. |
| Planning your day takes mental energy | **Today view**, **Dashboard**, **End-of-Day Review**, and the **AI assistant** help you see priorities and free focus slots. |
| Giving an AI access to your calendar is risky | **Scoped Argon2id API keys**, explicit **agent linking**, human **confirmation cards**, audit history, **one-click Undo**, and **unlinked agents get `403 Forbidden`**. |
| You want your calendar in other tools | **`.ics` export/import**, a **live `.ics` subscribe feed**, **JSON backups**, and a **public REST API + MCP server**. |
| Mobile devices feel slow with heavy 3D sites | The **WebGL-only Spline viewer**, **capped mobile render resolution**, **preloaded scene assets**, **service-worker caching**, and **reduced-motion/Data-Saver respect** keep the 3D experience smooth on phones. |

---

## 3. How the website works

### The big picture

```
Your browser (desktop or mobile)
        │
        ▼
Next.js web app (hosted on Vercel)  ──►  Supabase (Auth + Postgres database with Row-Level Security)
        │                                    │
        │                                    └── Supabase Edge Functions + scheduled jobs
        │                                        (nightly carry-forward, reminder dispatch)
        ├──► Claude AI (optional) ──► planning actions on your own data
        ├──► Notification channels (Web Push, Email via Resend, Telegram, WhatsApp, Slack, Discord)
        └──► Public REST API /api/v1/* and Remote MCP /api/mcp (for your scripts and agents)
```

1. **Sign in safely.** Accounts are handled by **Supabase Auth** (email + password, or Google sign-in). Every record in the database is protected by **Row-Level Security**, so each user can only see and change their own tasks, events, reminders, and settings.
2. **Capture and plan.** When you add a task or event, it is saved to your account in Postgres. Deadlines, urgency, categories, recurrence rules, reminders, and subtasks are all stored with it.
3. **Automatic intelligence on the server and in your browser.**
   - The **urgency engine** recalculates priority whenever deadlines change.
   - A scheduled **nightly carry-forward** job moves unfinished tasks into the next day and tracks how often they were carried, which raises urgency.
   - A **reminder dispatcher** sends due reminders through Web Push, email, or your connected chat channels.
4. **AI with guardrails.** The Claude-powered chat assistant reads your real planning data and proposes actions. Changes that modify or delete data are shown as **confirmation cards** unless you explicitly enable `ai_auto_apply`. Every action can be undone.
5. **Fast, app-like experience.** The site is a **Progressive Web App (PWA)**: it can be installed on your phone or desktop, works offline for cached pages, and caches the 3D Spline viewer script and scenes after the first visit. 3D scenes render through a lightweight WebGL-only viewer with mobile-resolution capping, and are automatically skipped if your device requests reduced motion or Data Saver.
6. **Open for integrations.** Everything you can do in the UI is also available through scoped REST API keys, the interactive API docs at `/docs`, a Streamable HTTP MCP server at `/api/mcp`, inbound/outbound project webhooks, and chat bots.

### Live site

Open **https://in-net-calendar.vercel.app** on any modern browser (Chrome, Edge, Safari, Firefox) on desktop or mobile. You can also install it as an app from your browser menu ("Install app" / "Add to Home Screen").

---

## 4. Complete user guide — how to use it

### 4.1 Create an account and sign in

1. Go to **https://in-net-calendar.vercel.app/login**.
2. Choose one of these:
   - **Email & password:** click **Create account**, enter your email and password, and submit.
   - **Google:** click the Google sign-in button and approve access.
3. If you signed up with email/password, open the **verification email** and click the confirmation link. If it does not arrive, use **Resend confirmation email** on the login screen and check your spam folder.
4. After verification you are taken to **Onboarding**.

**Forgot your password?** Click **Forgot password?** on the login page, enter your email, open the reset email, and set a new password.

### 4.2 Onboarding (first-time setup)

Onboarding asks for:

- **Your name**
- **Your timezone** (auto-detected from your browser, but you can change it)

Your timezone matters because all dates, times, deadlines, reminders, and daily boundaries are calculated in your local time. Finish onboarding to enter the workspace. On your first visit, a short **guided tour** explains the main features (you can skip it and reopen it later with `?tour=1` on the URL).

### 4.3 The Dashboard

The Dashboard is your daily overview. Depending on your layout settings, it includes:

- **Today's Tasks** — tasks due today with completion checkboxes.
- **Today's Schedule Timeline** — today's events in time order.
- **Upcoming Events (7 days)** — what's coming in the next week.
- **Mini Calendar** — a quick month view.
- **Summary widgets** — open tasks, due today, overdue, completed, etc.
- **AI Assistant prompt** — a quick way to ask Claude to prioritize your day.
- **Layout & Widgets** — show, hide, or reorder dashboard widgets.

On the dashboard you will also see the **3D robot companion** (a helpful quick-action button) — tap it for shortcuts like creating a task or showing overdue tasks.

### 4.4 Smart Quick-Add and the Command Omnibox (`Ctrl/⌘ + K`)

Press **`Ctrl + K`** (Windows/Linux) or **`⌘ + K`** (Mac) anywhere in the workspace, or use the quick-add box on the Tasks page. Type a task in plain language and press Enter.

The browser parses these tokens instantly (no AI call needed):

| Syntax | Meaning | Example |
| --- | --- | --- |
| `!emergency` `!high` `!medium` `!low` | Set a **manual urgency** (locked override) | `Fix production bug !emergency` |
| `#category` | Assign a category (created if needed) | `Read chapter 4 #Study` |
| `@5pm`, `@09:30`, `@14:00` | Time of day | `Call mom @7pm` |
| Natural dates | Dates/times in your timezone | `Submit report tomorrow 5pm`, `Dentist next Friday 10am`, `Pay rent Dec 25` |
| `every day` / `daily` | Repeats daily | `Take vitamins every day @8am` |
| `every weekday` / `weekdays` | Repeats Monday–Friday | `Standup every weekday @9:30am` |
| `every week` / `weekly` | Repeats weekly | `Review goals every week` |
| `every month` / `monthly` | Repeats monthly | `Pay electricity bill every month @10am` |
| `every year` / `yearly` | Repeats yearly | `Renew passport every year` |
| `every monday` … `every sunday` | Repeats on that weekday | `Team sync every monday @11am` |

**Example**

```
Submit physics lab report tomorrow @5pm !high #Study every week
```

This creates a task titled "Submit physics lab report" due tomorrow at 5:00 PM, marked High urgency, in the Study category, repeating every week.

If you write something complex the local parser cannot understand (for example "after the sprint planning meeting"), the app can optionally ask Claude to parse it when AI is configured.

### 4.5 Tasks

Open **Tasks** from the sidebar.

- **Smart lists:** All, Today, Overdue, This Week, Completed.
- **Search/filter:** filter by title, notes, or `#tag`, and filter by **urgency** and **category**.
- **Create a task:** click **New Task** (or quick-add). The task form supports:
  - Title and description
  - Due date/time (in your timezone)
  - Urgency (`low`, `medium`, `high`, `emergency`) — choosing manually locks it as an override
  - Category (for example `college`, `exam`, `work`)
  - **Important priority flag** (raises computed urgency)
  - **Recurrence** (RRULE presets: daily, weekdays, weekly, monthly, or custom `FREQ=...`)
  - **Reminders** (push/email/in-app, with snooze)
  - **Subtasks** (add, check off)
- **Complete a task:** click its checkbox. Completed tasks stay available under the **Completed** list.
- **Edit or delete:** click a task to edit, or delete it. Deleted tasks go to **Trash**, not immediately gone.

**Recurring tasks vs. single occurrence:** when you complete a recurring task, the next occurrence is generated based on the recurrence rule.

### 4.6 Today view & nightly carry-forward

Open **Today** from the sidebar.

- **Focus queue:** tasks due today, overdue items that need triage, and tasks carried forward from previous days.
- **Overdue triage:** overdue tasks are grouped separately so nothing silently slips.
- **End-of-Day Review:** review what is still open at the end of the day.
- **Nightly carry-forward:** unfinished tasks are carried into the next day automatically (via the scheduled `nightly-carry-forward` Supabase Edge Function). Each carry is counted, and repeated carry-forwards raise the task's urgency.

### 4.7 Dynamic Urgency — how priority is calculated

By default, urgency updates automatically (unless you set a manual override):

| Condition | Resulting urgency |
| --- | --- |
| Due within **6 hours** (or overdue less than 24 hours) | **High** (≤6h is **Emergency**) |
| Due within **7–24 hours** | **High** |
| Due within **25–72 hours** | **Medium** |
| Due in more than **72 hours**, or no deadline | **Low** |
| Overdue by **24 hours or more** | **Emergency** |
| Marked **Important** | One level higher |
| **Carried or postponed 2+ times** | One level higher |
| **Carried 4+ times** or total carry+postpone **5+ times** | **Emergency** |
| Urgency set manually | Locked to your choice |

Urgency thresholds (6h / 24h / 72h) are configurable under **Settings → Urgency Rules, Quiet Hours & AI Safety**. Tasks show their urgency with a colored badge and reasoning factors.

### 4.8 Calendar & Events

Open **Calendar** from the sidebar.

- **Views:** Month, Week, Day, and Agenda. Switch with the view buttons.
- **Navigate:** previous/next period, and jump to a date/month.
- **Create an event:** click a day or the add button, then fill in title, start/end time, category/color, notes, and recurrence.
- **Recurring events (RRULE):** create repeating event series (daily, weekly, weekdays, monthly, etc.).
- **Edit recurring events:** choose to edit the **whole series** or just a **single occurrence** (skip/override one date).
- **Conflicts:** overlapping events are highlighted so double-bookings are obvious.
- **Resize events:** quick buttons to adjust an event's duration by **−30m / +30m**.
- **Color coding:** events are colored by category for at-a-glance scanning.
- **Free focus slots:** the calendar can show available gaps between events for planning focus time.
- **ICS sync:** import/export `.ics` files or subscribe from external calendar apps using your private feed URL (see Settings).

### 4.9 Reminders & notifications

- **In-app notification center:** bell icon with unread notifications and actions.
- **Browser push notifications:** go to **Settings → Device Push Notifications** and enable push for this device. (Requires browser permission.)
- **Email reminders:** delivered via Resend when configured.
- **Quiet hours:** set times when notifications should stay silent; due reminders respect them.
- **Snooze:** snooze a reminder from the notification or reminder controls.
- **Chat channels:** connect Telegram, WhatsApp, Slack, or Discord in **Integrations** to receive reminders there.

### 4.10 AI Chat assistant (`Ctrl/⌘ + J`)

Press **`Ctrl + J`** / **`⌘ + J`** or open the AI chat drawer.

You can ask things like:

- "Plan my day and tell me what to focus on first."
- "What's overdue this week?"
- "Find me a 90-minute focus slot tomorrow afternoon."
- "Create a task to email the client tomorrow at 10am, high urgency."
- "Move my dentist appointment to Friday 3pm."

How it works safely:

- The assistant uses your actual tasks, events, and preferences.
- **Read-only answers** happen immediately.
- **Changes (create/update/delete/complete)** appear as **confirmation cards** for you to approve, unless you enable **AI auto-apply** in Settings.
- Every applied AI action can be **undone with one click**.
- Conversations are saved as persistent threads you can revisit.
- If no AI key is configured on the deployment, the chat is gracefully disabled; the rest of the app still works.

### 4.11 Search & saved filters

Open **Search** from the sidebar (or use the global search in the sidebar).

- Search across **tasks, events, categories, and reminders**.
- Quickly toggle task completion from results.
- **Save a search/filter** with a name and re-apply it later with one click.
- Delete saved filters you no longer need.

### 4.12 Analytics

Open **Analytics** from the sidebar.

Choose a range (**14, 30, or 90 days**) to see:

- Overall completion progress (completed vs. total tasks).
- **Completion velocity** trends over time.
- **Carried-forward insights** — where work is getting stuck.
- **Peak focus hours** — when you get things done best.
- Charts rendered with Recharts.

### 4.13 Integrations Hub

Open **Integrations** from the sidebar.

Available connection types:

- **Telegram (two-way bot):**
  1. Create a bot with `@BotFather` and paste its token.
  2. The webhook is registered automatically with a per-connection secret.
  3. Generate a link code in the app and send `/start CODE` or `link CODE` to your bot.
  4. After linking, chat commands work: quick-add text, `remind me to …`, `event … at 3pm`, `today`, `tasks`, `agenda`, `done 2`, `delete 2`, `search …`, `help`.
  5. Due reminders are delivered to your linked chat.
- **WhatsApp (Cloud API):** paste Phone number ID, permanent access token, and Meta app secret; copy the Callback URL and Verify token into Meta → WhatsApp → Configuration, subscribe to `messages`, then send `link CODE` from WhatsApp. Inbound webhooks are verified with `X-Hub-Signature-256`.
- **Gmail / Outlook:** requires OAuth env variables (see setup section). Add the redirect URI, click **Connect**, then send test emails, receive email-channel reminders, or sync unread emails whose subject contains `INNET` into tasks.
- **Slack / Discord:** paste an incoming webhook URL to receive due-reminder notifications in a channel.
- **Custom webhook / automation:** point any public HTTPS endpoint (n8n, Make, Home Assistant, ntfy bridge, etc.) at the webhook. Requests are signed with `X-INNET-Signature: sha256=HMAC_SHA256(secret, "${timestamp}.${body}")`, `X-INNET-Timestamp`, and `X-INNET-Event`.
- **Future projects:** under **Projects & Webhooks**, click **Connect a project** to generate a scoped API key (`innet_sk_…`), an inbound webhook URL (`/api/inbound/<userId>/<token>`), and outbound webhooks subscribed to task/event/reminder events. Inbound accepts natural language (`{"text":"Pay rent tomorrow at 9am"}`) or structured actions (`create_task`, `create_event`, `create_reminder`, `complete_task`, `delete_task`, `list_tasks`, `today`, `agenda`, `search`, `ping`). Tokens and keys can be rotated or revoked any time.
- **Security:** credentials are encrypted with AES-256-GCM (`v1.` format). Link codes are 8 characters, stored hashed, valid 15 minutes, single-use. Outbound webhook destinations reject localhost/private IPs. Public inbound routes are rate limited and never require a browser session; management routes always require your signed-in session.

### 4.14 Developer access: API keys, agent links, REST API & MCP

Open **Settings → Developer / Agent access panel**, or visit **`/docs`** for the interactive API documentation and `/api/v1/openapi.json` for the OpenAPI 3.1 spec.

**API keys**

- Create scoped keys (`innet_sk_...`) protected with **Argon2id** hashing.
- Scopes: `read`, `create`, `update`, `complete`, `delete` (as applicable).
- Use them with `Authorization: Bearer innet_sk_...`.
- Supports `Idempotency-Key` on create calls for safe retries.

**Example request**

```bash
curl -X POST https://in-net-calendar.vercel.app/api/v1/tasks \
  -H "Authorization: Bearer innet_sk_xxxxxxxxxxxx_secret" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: sync-batch-001" \
  -d '{"title": "Prepare sprint review", "urgency": "high"}'
```

**Main endpoints**

| Method | Path | Scope | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/tasks` | read | List tasks (filter by status, urgency, search, today_only) |
| POST | `/api/v1/tasks` | create | Create a task (supports `Idempotency-Key`) |
| PATCH | `/api/v1/tasks/:id` | update | Update title, due date, urgency, status, tags, description |
| POST | `/api/v1/tasks/:id/complete` | complete | Complete a task with lifecycle + audit history |
| DELETE | `/api/v1/tasks/:id` | delete | Soft-delete a task to 30-day Trash |
| GET | `/api/v1/events` | read | Expand recurring events inside `[start, end]` |
| POST | `/api/v1/events` | create | Create an event or recurring series |
| PATCH | `/api/v1/events/:id` | update | Edit an event series |
| DELETE | `/api/v1/events/:id` | delete | Delete a series or skip a single occurrence |
| GET/POST | `/api/v1/reminders` | read/create | List or schedule push, email, or in-app reminders |
| PATCH/DELETE | `/api/v1/reminders/:id` | update/delete | Snooze, edit, or soft-delete a reminder |
| GET | `/api/v1/calendar` | read | Combined calendar payload (events + dated tasks) |
| GET | `/api/v1/search?q=...` | read | Search tasks, events, categories, reminders |
| POST | `/api/mcp` | per-tool | Remote Model Context Protocol (Streamable HTTP) server |

**Agent access links & linking**

- **Single-use access links:** create a labelled link (24-hour expiry) and share it with an AI agent or assistant you trust.
- **Agent registration / redeem:** agents can self-register or redeem a link at `/login/agent/register` and `/login/agent/redeem`.
- **Explicit human approval:** a self-registered agent is **unlinked** and always receives **`403 Forbidden`** until you approve/link it to your account in Settings.
- **Remote MCP:** point any Streamable HTTP MCP client at `https://in-net-calendar.vercel.app/api/mcp` with your Bearer API key.
- **Audit & revocation:** API requests are logged under API requests; keys and links can be revoked at any time.

### 4.15 Trash & restore

- Deleted tasks and events go to **Trash** and stay recoverable for **30 days**.
- Open **Trash** from the sidebar to **Restore** a task/event or permanently clear it.
- Deleting from Trash is permanent.

### 4.16 Settings & personalization

Open **Settings** from the sidebar (or click your account area). Available sections:

- **Profile** — name, timezone.
- **Appearance & Calendar Preferences** — dark/light theme, accent colors, interface density, default calendar view, week start day, and more.
- **Change Password** — update your password.
- **Urgency Rules, Quiet Hours & AI Safety** — customize urgency thresholds, set quiet hours, and choose whether AI changes auto-apply or require confirmation.
- **Dashboard Layout & Widgets** — toggle widgets on/off and reorder them.
- **Device Push Notifications** — enable/disable browser push on this device.
- **Backups, `.ics` Sync Feed & Timetable Import:**
  - **JSON backup** — download a full backup of your data, and import one.
  - **`.ics` export / import** — move calendar data between apps.
  - **Live `.ics` subscribe feed** — a private tokenized URL you can add to Google Calendar, Apple Calendar, Outlook, etc.
  - **AI timetable screenshot import** — upload a timetable image and let AI extract events (requires Anthropic key).
- **Developer / Agent access** — API keys, agent links, connected projects, API request history.
- **Account controls** — sign out, or delete your account (requires server secret key and removes your data).

### 4.17 Install as an app, offline use, mobile & 3D

- **Install the PWA:** in Chrome/Edge use the install icon in the address bar; on iOS Safari use **Share → Add to Home Screen**.
- **Offline support:** Serwist service worker caches app assets and pages. The Spline viewer script and 3D scenes are cached after first visit, so repeat visits load faster.
- **Mobile 3D:** both the login background and dashboard robot work on phones. On high-DPI phones the 3D render resolution is capped for performance while keeping the same visual size.
- **Reduced motion / Data Saver:** if your device has `prefers-reduced-motion` enabled, reduced motion turned on in Settings, or Data Saver enabled in your browser, 3D scenes are intentionally skipped and a static background is shown. Everything else still works normally.

---

## 5. Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + K` / `⌘ + K` | Open the command omnibox for quick-add and navigation |
| `Ctrl + J` / `⌘ + J` | Open/close the AI chat assistant drawer |

---

## 6. FAQ & troubleshooting

**I can't sign in with Google.**
Make sure Google is enabled in Supabase → Authentication → Providers and that your Google OAuth app is published (or your email is added as a test user). If this is a self-hosted deployment, also verify the redirect URLs in the setup guide below.

**I didn't receive the verification email.**
Check spam/promotions. On the login screen, use **Resend confirmation email**. Make sure Supabase email confirmation is configured correctly.

**The 3D scene isn't showing on my phone.**
Check whether reduced motion is enabled on the device or in Settings, or whether Data Saver is enabled in your browser. These intentionally skip the 3D scenes to save data/battery. Otherwise the scene loads with the lightweight WebGL viewer.

**Reminders aren't arriving.**
- For browser push: enable notifications for this device in Settings and allow notifications in your browser.
- Check quiet hours in Settings.
- Check that your reminder time is due and the reminder dispatcher/cron is configured (self-hosted deployments).
- For email: ensure `RESEND_API_KEY` and `EMAIL_FROM` are set.

**The AI assistant says it's unavailable.**
The AI chat requires `ANTHROPIC_API_KEY` to be configured on the deployment. All other features work without it.

**Where did my deleted task go?**
Open **Trash** in the sidebar. Items stay recoverable for 30 days, then can no longer be restored.

**Does the app work offline?**
Yes, for cached pages/assets through the PWA service worker. Changes need connectivity to sync to the database.

**Is my data private?**
Yes: authentication is handled by Supabase Auth and every database row is protected by Row-Level Security. Only you (and agents you explicitly link/authorize) can access your data. Integration credentials are encrypted with AES-256-GCM.

**How do I use IN NET Calendar from Telegram/WhatsApp?**
Link your chat in **Integrations** using a link code, then send commands like `Pay rent tomorrow 9am !high #Bills`, `today`, `agenda`, `done 2`, or `search exam`.

**How do I get an API key?**
Go to **Settings** and use the Developer Access panel, or open `/docs` for API details, then create a key with only the scopes you need.

**Can other AI agents use my calendar?**
Yes — through scoped API keys and the MCP server, with explicit linking. Unlinked agents are blocked with `403`.

---

## 7. Implemented architecture (Phases 1–10)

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

### Tech stack

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript
- **Styling/UI:** Tailwind CSS, Radix UI primitives, Lucide icons, Recharts
- **Data & Auth:** Supabase (Postgres + Auth + Row-Level Security), Supabase Edge Functions
- **Data fetching:** TanStack React Query
- **Forms & validation:** React Hook Form + Zod
- **AI:** Anthropic Claude via Vercel AI SDK
- **3D:** Spline WebGL viewer (lazy-loaded, cached)
- **PWA:** Serwist service worker
- **Notifications:** Web Push (VAPID), Resend email, Telegram/WhatsApp webhooks
- **Hosting:** Vercel
- **Testing:** Vitest (unit), Playwright (E2E)

### Project structure (high level)

```
src/
  app/
    (auth)/          Login, register, forgot/reset password, agent login/redeem
    (app)/           Dashboard, Today, Tasks, Calendar, Search, Integrations,
                     Analytics, Settings, Trash
    api/             REST endpoints, v1 API, MCP, AI chat, webhooks, cron
    onboarding/      Timezone & profile setup
    docs/            Interactive developer API docs
  components/        UI + feature components (tasks, calendar, ai, settings, ...)
  lib/               Engines (urgency, NLP parser, recurrence, free slots),
                     Supabase clients, schemas, integrations
  stores/            Client state (UI store)
supabase/
  migrations/        Database schema + security + grants + schedules
  functions/         Edge Functions (nightly-carry-forward, dispatch-reminders)
e2e/                 Playwright tests
```

---

## 8. Setup & deployment guide (developers)

### 8.1 Environment variables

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

### 8.2 Database migrations & Edge Functions (Supabase)

Apply all migrations in order to your Supabase Postgres database:

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_security_hardening.sql`
3. `supabase/migrations/0003_phases_2_to_10_extensions.sql`
4. `supabase/migrations/0005_role_table_grants.sql` *(ensures `authenticated` and `service_role` PostgreSQL table privileges match RLS rules)*
5. `supabase/migrations/0004_pg_cron_schedules.sql` *(requires `pg_cron` + `pg_net` enabled cleanly with Vault/URL configuration)*

Deploy Supabase Edge Functions if using hosted nightly carry-forward & push dispatch:

- `supabase/functions/nightly-carry-forward/index.ts`
- `supabase/functions/dispatch-reminders/index.ts`

### 8.3 Supabase Auth configuration

In Supabase Dashboard → **Authentication → URL Configuration**:

- Set **Site URL** to `http://localhost:3000` (or your Vercel production URL)
- Add redirect URLs:
  - `http://localhost:3000/auth/callback` (and `https://your-app.vercel.app/auth/callback`)
  - `http://localhost:3000/auth/confirm` (and `https://your-app.vercel.app/auth/confirm`)

### 8.4 Quick launch & GitHub push (Windows)

- Double-click `start-in-net-calendar.bat` (or pass `dev`, `start`, `prod`, `check`, `e2e`, `env`, or `push`):
  - `[1]` Start Dev Server + auto-open browser once ready (`http://localhost:3000`, falls back to `3001` if busy)
  - `[2]` Quick-start existing production build (instant local PWA test)
  - `[3]` Rebuild & start production server
  - `[4]` Run `test`, `typecheck`, and `lint`
  - `[5]` Build & run Playwright E2E tests
  - `[6]` Edit `.env.local` in Notepad
  - `[7]` Push local changes to GitHub (`push.bat`)
- Double-click `push.bat` (blocks `.env.local` and `.env.vercel` from ever being committed)

### 8.5 Integrations Hub setup notes

Open **Integrations** in the sidebar (`/integrations`). All connection state and encrypted credentials are stored inside your existing `settings.ai_auto_apply.__integrationHub` JSONB key — no extra database migration is required.

- **Telegram (two-way bot):** Create a bot with `@BotFather`, paste its token in Integrations. The webhook `…/api/integrations/telegram/webhook/<connectionId>` is registered automatically (with a per-connection secret header). Generate a link code and send `/start CODE` or `link CODE` to the bot. After linking, chat commands work: quick-add text, `remind me to …`, `event … at 3pm`, `today`, `tasks`, `agenda`, `done 2`, `delete 2`, `search …`, `help`. Due reminders are delivered to the linked chat.
- **WhatsApp (Cloud API):** Paste your Phone number ID, permanent access token, and Meta app secret. Copy the Callback URL (`…/api/integrations/whatsapp/webhook/<connectionId>`) and Verify token into Meta → WhatsApp → Configuration, subscribe to `messages`, then link your number by sending `link CODE` from WhatsApp. Inbound webhooks are verified with `X-Hub-Signature-256`.
- **Gmail / Outlook:** Set the OAuth env vars above, add the redirect URI `<NEXT_PUBLIC_SITE_URL>/api/integrations/oauth/<gmail|outlook>/callback` in Google Cloud / Microsoft Entra, then click **Connect**. You can send test emails, receive email-channel reminders, and sync unread emails whose subject contains `INNET` into tasks.
- **Slack / Discord:** Paste an incoming webhook URL to receive due reminder notifications in a channel.
- **Custom webhook / automation:** Point any public HTTPS endpoint (n8n, Make, Home Assistant, ntfy bridge, custom server) at the webhook. Requests are signed with `X-INNET-Signature: sha256=HMAC_SHA256(secret, "${timestamp}.${body}")`, `X-INNET-Timestamp` and `X-INNET-Event`.
- **Future projects:** Under **Projects & Webhooks**, click **Connect a project** to generate a scoped API key (`innet_sk_…`), an inbound webhook URL (`/api/inbound/<userId>/<token>`), and outbound webhooks subscribed to task/event/reminder events. Inbound accepts either natural language (`{"text":"Pay rent tomorrow at 9am"}`) or structured actions (`create_task`, `create_event`, `create_reminder`, `complete_task`, `delete_task`, `list_tasks`, `today`, `agenda`, `search`, `ping`). Tokens and keys can be rotated or revoked at any time from the project card.
- **Security:** Credentials are encrypted with AES-256-GCM (`v1.` format). Link codes are 8 characters, stored hashed, valid for 15 minutes, single-use. Outbound webhook destinations reject localhost/private IPs. Public inbound routes are rate limited and never require a browser session; management routes always require your signed-in session.

---

## 9. Manual verification commands

*(On Windows PowerShell, use `npm.cmd` / `npx.cmd`.)*

```powershell
npm.cmd install
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test
npm.cmd run build
npm.cmd run test:e2e
```

---

**Built with care by IN NET CREATIONS.** For questions, feedback, or support, contact `innetcreations@gmail.com`.

# Calendar Features & Personalization Guide

IN NET Calendar delivers Google Calendar and Microsoft Outlook Calendar parity inside an original, bilingual workspace while preserving existing personal tasks, reminders, and urgency rules.

---

## 1. Nine Calendar Views (`/calendar`)

Switch instantaneously from the calendar toolbar or save your preferred default view in **Settings** (`settings.default_view`):

1. **Day** — Hourly schedule grid with overdue/due tasks and focus blocks
2. **Work Week** — Monday–Friday professional schedule view
3. **Week** — Full 7-day timeline view
4. **Month** — Interactive calendar cells with holiday/festival badges and multi-calendar color pills
5. **Year** — 12-month compact heat/date overview for fast jumping
6. **Agenda** — Chronological event + task feed
7. **Schedule** — Clean multi-day timeline strip
8. **List** — Scannable tabular list view for filtering and printing
9. **Custom Date Range** — Select arbitrary start/end spans

Keyboard shortcuts in the workspace: **`N`** (new event), **`T`** (jump to today), **`Ctrl/⌘ + K`** (quick-add & search omnibox), **`Ctrl/⌘ + J`** (AI assistant drawer).

---

## 2. Multiple Calendars, Sharing & Layers

- **Personal Multi-Calendars (`user_calendars`, `/api/calendars`):** Create independent Personal, Work, College, Business, Family, Birthdays, Projects, or Travel calendars with custom colors, visibility toggles, favorites, and default status.
- **Calendar Sharing (`calendar_shares`):** Share any user-owned calendar with collaborators by email using granular roles: `free_busy` (hides private titles), `read`, `write`, `manage`, or `owner`, with instant revocation.
- **11 Global & Regional Personalization Layers (`/api/personalization`):** Toggle independently without touching personal events:
  - International events · Global awareness days · Country holidays · State holidays · District festivals · City festivals · Religious events · Cultural festivals · Sports & entertainment · Astronomy & seasonal · User personal events.
- **Visual Distinction:** Color legend distinguishes personal events, external synced events, national/state holidays, regional/cultural festivals, and international observances.

---

## 3. Advanced Event Management, Recurrence & RSVP

- **Rich Event Properties (`EventModal.tsx`):** Start/end date & time, all-day & multi-day spans, location, online meeting link (`https://...`), availability status (`busy`, `free`, `tentative`, `out_of_office`), privacy (`default`, `public`, `private`), timezone preservation, color, notes, and linked tasks.
- **Recurrence Series Split (`src/lib/operations/events.ts`):** When editing a repeating event, choose:
  - **This occurrence only** (detached exception via `rrule_exceptions` + new standalone event),
  - **This & future occurrences** (terminates previous `RRULE` with `UNTIL` and creates a continuation series from `occurrence_start_at`), or
  - **Entire series**.
- **Invitations & RSVP (`/api/events/[id]/attendees`, `/api/events/[id]/rsvp`):** Add required/optional attendees, track `pending` / `accepted` / `declined` / `tentative` statuses, and reply directly from event details.
- **Scheduling Assistant (`/api/scheduling/find-time`):** Scans existing busy intervals and working hours across invitees (hiding private event titles for `free_busy` shares) to propose available meeting slots.
- **Templates & Booking Links (`/api/scheduling/templates`, `/api/scheduling/links`, `/book/[slug]`):** Save reusable event templates (e.g., 30-min Sync, Focus Block, Out-of-Office) and publish shareable public booking links at `/book/<slug>`.
- **Quick Create, ICS & Print:** Single-line NLP quick creation powered by `chrono-node`, drag/drop scheduling, `.ics` import (`/api/calendar/import-ics`), `.ics` export (`/api/export/ics` plus optional `?include_global=true` to include personalized regional holidays & festivals), live tokenized `.ics` subscribe feed (`/api/feed/ics`), JSON export, global event bookmarking/notes/hiding (`user_event_overrides`), and print-friendly styling.
- **Themes, Festival Automation & Propagation:** `AppShell` and `ThemeSyncProvider` dynamically apply all 23 built-in and custom Admin themes (plus active scheduled festival rules matching date/country/state) as workspace CSS tokens; users can override presets in Settings → Regional Calendar & Themes, and Dashboard Timeline, Upcoming (7d), and Workspace Search automatically reflect global/regional calendar updates alongside personal events.

---

## 4. Regional Location Onboarding, Privacy Consents & Bilingual EN/TA Workspace

- During onboarding (`/onboarding`) or anytime in **Settings → Regional Calendar**, set Country, State/Province, District, City/Locality, and Preferred Timezone (plus optional saved **Travel Locations** to browse destination festivals without losing home calendar settings).
- Optional browser geolocation is strictly **opt-in** on user click (`Permissions-Policy: geolocation=(self)`) and can be revoked back to manual region selection in Settings at any time.
- Explicit **Privacy & Communication Consents** (`consent_records`) let signed-in users control optional usage analytics and Admin regional/festival announcement opt-in directly inside Settings.
- Switch UI language instantaneously between **English (`EN`)** and **Tamil (`தமிழ்`)** from the workspace top bar or sidebar (`src/lib/i18n/`).

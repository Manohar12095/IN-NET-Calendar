# Public API v1 & Remote MCP Documentation

IN NET Calendar preserves all existing authenticated developer endpoints and extends the `/api/v1/*` surface and Streamable HTTP **Remote MCP** server (`/api/mcp`). Interactive OpenAPI documentation is published at **`/docs`** and machine-readable **OpenAPI 3.1.0** schema at **`/api/v1/openapi.json`**.

---

## 1. Authentication & Security Model

- **Scoped API Keys (`innet_sk_...`):** Created in **Settings → Developer / Agent access** or via single-use access links (`/login/agent/redeem`), hashed with **Argon2id**.
- **Scopes:** `read`, `create`, `update`, `complete`, `delete`.
- **Human-Approved Agent Linking:** Unlinked external agents always receive **`403 Forbidden`** until explicitly approved by the owning user.
- **Idempotency:** Supported via `Idempotency-Key` header (`api_idempotency_keys`).
- **Rate Limiting:** Distributed sliding window via Upstash Redis (`UPSTASH_REDIS_REST_*` / `KV_REST_API_*`) with local fallback.

```bash
curl -H "Authorization: Bearer innet_sk_xxxxxxxxxxxx_secret" \
  "https://in-net-calendar.vercel.app/api/v1/global-events?country=IN&state=Tamil%20Nadu&start=2026-01-01&end=2026-12-31"
```

---

## 2. Public REST API (`/api/v1/*`)

### Preserved Core Endpoints
| Method | Endpoint | Scope | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/tasks` | `read` | List tasks (`status`, `urgency`, `search`, `today_only`) |
| `POST` | `/api/v1/tasks` | `create` | Create task |
| `PATCH` | `/api/v1/tasks/[id]` | `update` | Update task fields |
| `POST` | `/api/v1/tasks/[id]/complete` | `complete` | Complete task with lifecycle audit |
| `DELETE` | `/api/v1/tasks/[id]` | `delete` | Soft-delete task to 30-day Trash |
| `GET` | `/api/v1/events` | `read` | Expanded personal & recurring events in `[start, end]` |
| `POST` | `/api/v1/events` | `create` | Create personal event or `RRULE` series |
| `PATCH` | `/api/v1/events/[id]` | `update` | Update series, occurrence, or `future` split |
| `DELETE` | `/api/v1/events/[id]` | `delete` | Soft-delete or exclude single occurrence |
| `GET` / `POST` | `/api/v1/reminders` | `read` / `create` | List or schedule reminders |
| `PATCH` / `DELETE` | `/api/v1/reminders/[id]` | `update` / `delete` | Snooze, edit, or soft-delete reminder |
| `GET` | `/api/v1/calendar` | `read` | Combined user calendar payload |
| `GET` | `/api/v1/search` | `read` | Search tasks, events, categories, reminders |

### Added Global Calendar & Multi-Calendar Endpoints
| Method | Endpoint | Scope | Query Params / Payload |
| --- | --- | --- | --- |
| `GET` | `/api/v1/global-events` | `read` | `start` (`YYYY-MM-DD`), `end`, `country`, `state`, `district`, `q` |
| `GET` | `/api/v1/countries` | `read` | List configured countries, default timezones & calendar systems |
| `GET` | `/api/v1/regions` | `read` | Query administrative regions/states & districts by country |
| `GET` | `/api/v1/recommendations` | `read` | Personalized upcoming global/regional recommendations for the user |
| `GET` | `/api/v1/calendars` | `read` | User's multi-calendars (`user_calendars`) & active shares (`calendar_shares`) |
| `GET` | `/api/v1/free-busy` | `read` | `range_start`, `range_end`, `duration_minutes` (10–480) |
| `GET` | `/api/v1/openapi.json` | Public | OpenAPI 3.1.0 JSON schema |

---

## 3. Remote MCP Server (`/api/mcp`)

Point Streamable HTTP MCP clients at `https://in-net-calendar.vercel.app/api/mcp` with Bearer token auth. All **17 registered MCP tools** enforce per-tool API scopes:

- **Tasks & Summary:** `get_daily_summary`, `list_tasks`, `create_task`, `update_task`, `complete_task`, `delete_task`
- **Events & Search:** `list_events`, `create_event`, `update_event`, `delete_event`, `get_calendar`, `find_free_slots`, `search_workspace`
- **Reminders:** `list_reminders`, `create_reminder`
- **Global & Multi-Calendar Extensions:** `get_global_events`, `list_user_calendars`

---

## 4. Internal Workspace & Admin Routes (Summary)

- **Workspace Personalization & Calendar Parity:** `/api/geography`, `/api/personalization`, `/api/global-events`, `/api/calendars`, `/api/events/[id]/attendees`, `/api/events/[id]/rsvp`, `/api/scheduling/{find-time,templates,links}`, `/api/calendar/import-ics`, `/api/public/book`
- **External Calendar Sync:** `/api/calendar-sync/oauth/{google,outlook}/{start,callback}`, `/api/calendar-sync/connections`, `/api/cron/calendar-sync`
- **Hidden Admin APIs (Admin session + RBAC required):** `/api/admin/{auth/*,dashboard,cms,enquiries,themes,global-events/*,geography,analytics,seo,users/*,activity,security,settings,languages,notifications,backups/*,system-health,roles,audit-logs,ai-kb}`

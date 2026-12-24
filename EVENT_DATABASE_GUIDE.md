# Global Event Database & Calendar Systems Guide

IN NET Calendar separates official global/regional event definitions from user personal events (`public.events`) and user-specific overrides (`public.user_event_overrides`).

---

## 1. Record Separation Model

| Entity | Table | Purpose |
| --- | --- | --- |
| **Canonical Event** | `public.calendar_events` | Immutable `canonical_event_id`, title/local name/alternates, geo scope (`country_code`, `admin1_code`, `district_or_county`, `locality`), `calendar_system`, `date_rule`, `official_status`, source metadata |
| **Annual Occurrence** | `public.calendar_event_instances` | Computed year-by-year rows `(event_id, calendar_year)` containing `local_start_date`, `local_end_date`, `sunset_start`, `confirmation_status` (`confirmed` / `provisional` / `pending_organizer` / `seasonal_window`) |
| **Change History** | `public.event_change_history` | Old value, new value, admin login ID, timestamp, reason, and `update_scope` (`this_year`, `future`, `series`, `exception`, `discontinue`) |
| **Competing Source Claims** | `public.event_date_claims` | Retains conflicting gazette/religious/organizer claims for explicit admin resolution via `/api/admin/global-events/verify` |

This guarantees movable lunar/lunisolar festivals are never permanently frozen onto a single Gregorian date across future years, and admin edits never mutate private user calendars.

---

## 2. Movable Calendar Systems Engine (`src/lib/global-calendar/date-systems.ts`)

Using built-in `Intl.DateTimeFormat` astronomical/Islamic/Hebrew/Chinese calendars alongside Meeus/Oudin computus and Tamil solar rule resolvers (with LRU per-year ICU caching in `YEAR_CALENDAR_CACHE`), the date engine handles:

- **Gregorian** (`gregorian`): Fixed-month/day rules and nth-weekday rules.
- **Christian Computus** (`christian`): Western Gregorian Easter (`computeWesternEaster`), Orthodox Julian Easter (`computeOrthodoxEaster`), Good Friday, Ash Wednesday, Palm Sunday, Pentecost, Christmas.
- **Hijri** (`hijri`): Ramadan, Eid al-Fitr, Eid al-Adha, Islamic New Year, Ashura, Mawlid, Laylat al-Qadr, Arafah, Arba'een — flagged with **`sunset_start = true`** and **`confirmation_status = "provisional"`** so users clearly see sunset-evening conventions and regional moon-sighting dependency.
- **Hebrew** (`hebrew`): Rosh Hashanah, Yom Kippur, Sukkot, Passover, Hanukkah (`sunset_start = true`).
- **Hindu Lunisolar & Tamil Calendar** (`hindu_lunisolar`, `tamil`): Pongal, Thai Pongal, Mattu Pongal, Thaipusam, Tamil New Year, Diwali, Holi, Ganesh Chaturthi, Janmashtami, Maha Shivaratri, Navaratri, Karthigai Deepam, Panguni Uthiram, Vaikasi Visakam, Aadi Pooram.
- **Additional Traditional Calendars:** Buddhist (`buddhist` — Vesak, Asalha Puja), Balinese (`balinese` — Nyepi, Ogoh-ogoh, Melasti, Galungan & Kuningan via Pawukon), Tibetan, Chinese Lunisolar (`chinese_lunisolar`), Sikh, Badí', Zoroastrian, Ethiopian, Nepali Bikram Sambat, and Japanese traditional seasonal observances.
- **Official Gazettes, Edition Instances & Specificity Selection:** Applies **Tamil Nadu G.O. 708/2026** across all 24 notified 2026 Tamil Nadu government holidays (`source_section = "E1"`, `confirmation_status = "confirmed"`, `calculation_method = "tn_go_708_2026"`), Volume IV Section `V` confirmed 2026/2027 edition listings (`Vodun Days 2027`, `Taiwan Lantern Festival 2027`, `Yanshui Beehive 2027`, `Dak'Art 2026`), and Section `U6` 2027 multi-faith indicative cross-checks (retaining `sunset_start = true`). Date selection prioritizes rule specificity, and exception overrides (`is_exception_override`) suppress regeneration across the entire overridden event/year.

---

## 3. Global Propagation & Recurrence Update Scopes

Whenever an administrator creates, edits, verifies, or unpublishes a global calendar record:

1. `system_settings.global_calendar_version` increments atomically (`bumpGlobalCalendarVersion()`).
2. All personalized consumers fetch from the centralized API (`/api/global-events`, `/api/v1/global-events`, Calendar views with window-focus refetch, Dashboard Daily Summary timeline & upcoming cards, `/api/search` & Search Workspace, AI tools `get_global_and_regional_events`, recommendations, and `/api/export/ics?include_global=true`) — using paged Postgres queries filtered after loading date windows (`personalization.ts`) so high-density windows never truncate regional matches before filtering. Zero hardcoded frontend festival arrays exist.
3. For recurring global events, admins select an explicit scope:
   - `this_year`: updates only the selected calendar year instance.
   - `future`: updates instances from the target year onward.
   - `series`: updates the canonical event rule and future instances.
   - `exception`: overrides a specific date instance while preserving the base rule.
   - `discontinue`: marks the event inactive/unpublished from that point forward while retaining historical years.

---

## 4. Eight-Tier Source Verification Priority

Verification runs via **Admin Control Centre → Global Events & Festivals** (`/api/admin/global-events/verify`) following strict source precedence:

1. Government Gazette & statutory official notifications
2. State, district, and municipal administration notices
3. Official religious institutions & recognized panchang/moon-sighting authorities
4. Official event organizers
5. UN, UNESCO & international agencies
6. Academic calendars (corroboration)
7. Reputable journalism
8. Community/user submissions (marked `provisional` until admin verification)

# Encyclopedia Event Import Guide

IN NET Calendar includes an idempotent, auditable import pipeline (`src/lib/global-calendar/encyclopedia-parser.ts`, `volume4-parser.ts`, `volume4-geography.ts`, `encyclopedia-geo.ts`, `encyclopedia-text.ts`, `encyclopedia-types.ts`, and `importer.ts`) transforming all four encyclopedia source volumes into searchable relational records, excluding meta/rule/coverage/geographic-index prose from event creation.

---

## 1. Source Files

All uploaded encyclopedia volumes are preserved verbatim in the repository under `supabase/seed/encyclopedia/`:

1. `World_Calendar_Events_Encyclopedia_V1.txt` (138,271 bytes) — Core global observances, national holidays, Indian national/state festivals, Tamil Nadu statewide (including TN G.O. 708/2026) and district events, movable-event rules, taxonomy, and verification guidance.
2. `World_Calendar_Events_Encyclopedia_V2_NEW_CONTENT_ONLY.txt` (221,126 bytes) — Additive worldwide coverage (US states, Canadian provinces, Australian, European, Asian, African, Latin American regional festivals, extended Indian & Tamil Nadu district festivals, additional religious systems, and duplicate-detection rules).
3. `World_Calendar_Events_Encyclopedia_V3_NEW_CONTENT_ONLY.txt` (88,522 bytes) — Additive supplemental worldwide observances, regional celebrations, recurring series, and verification refinements.
4. `World_Calendar_Events_Encyclopedia_V4_NEW_CONTENT_ONLY.txt` (297,513 bytes) — Volume IV Master Expansion: Section `T` (recent UN/UNESCO observances), Section `U` (`U1`–`U4` global/India structured `EVENT ID:` locality records + Panama Herrera correction, `U5` international recurring sports/arts/trade families, `U6` 2027 multi-faith cross-check appendix), Section `V` (verified 2026/2027 event instances including Vodun Days 2027, Taiwan Lantern Festival 2027, Yanshui Beehive 2027, and Dak'Art 2026), and Section `W` (ISO 3166-1 249-country and ISO 3166-2 5,046-subdivision geographic index imported strictly into `countries` / `administrative_regions` rather than as events).
5. `World_Calendar_Events_Encyclopedia_MASTER_README.txt` (875 bytes) — Master edition snapshot manifest and ISO verification notes.

Original source text snippets and volume provenance remain stored per record (`notes` / `event_import_items.raw_payload`) so historical context is never lost during normalization.

---

## 2. Calendar Collection Mapping, Deduplication & Boundary Correction Rules

Parsed records map cleanly into 4 primary `global_calendars` collections:
- Tamil Nadu (`IN` / `Tamil Nadu`) → `tamil-nadu-38-districts`
- Other India (`IN`) → `india-national-states`
- Global (no country) → `global-un-observances`
- Other Countries → `global-national-days`

During parsing (`parseAllEncyclopedias()`):

- **Canonical Event Keys (`canonical_event_id`):** Computed deterministically from normalized canonical name, country, state/province, district/county, locality, and calendar system so spelling variants do not spawn duplicates while distinct local festivals sharing a deity or date (e.g., village Mariamman festivals across different districts) remain distinct.
- **V2 / V3 & V1 Authoritative Merging:** Newer additive volumes extend existing records cleanly without duplicating keys, while authoritative V1 gazette entries (such as the 24 TN G.O. 708/2026 entries) preserve confirmed dates.
- **Mandatory Tamil Nadu Administrative Correction:**
  Any parsed reference to **Koovagam Koothandavar Festival** is automatically enforced to:
  - **Country:** `India` (`IN`)
  - **State:** `Tamil Nadu` (`TN`)
  - **District:** `Kallakurichi` (Ulundurpet region; legacy `Villupuram` district assignment stripped)
  - **Locality:** `Koovagam`
- **Volume IV Panama Boundary Correction & Section W Isolation:**
  - `Festival Nacional del Manito Ocueño` (`PAN-HER-OCU-MANITO`) is canonically mapped to `Panama -> Herrera -> Ocú` (never Los Santos Province).
  - Section `W` geographic index rows (`249` ISO 3166-1 countries + `5,046` ISO 3166-2 subdivisions) and Sections `X`/`Y`/`Z` reference notes are excluded from `calendar_events` generation and routed strictly through `parseVolume4Geography()` into `ensureBaseGeographySeeded()` (preserving short-code India/US/CA/AU states without duplication).
- **Exception Preservation:** Existing `is_exception_override` annual instances in `calendar_event_instances` suppress automatic regeneration across that overridden event/year.

### Live Import Verification (V1 + V2 + V3 + V4 Master Edition)
- **2,756 canonical events active** (`V1`: 1,429, `V2`: 1,125, `V3`: 198, `V4`: 178 parsed; `120` net new + `2,636` updated/enriched) · **15,493 annual instances generated** · **88 duplicates skipped** · **0 failed** · **183 zero-instance records** (organizer-pending / multi-year sports & biennale parent families awaiting future confirmation) · **251 countries** (`249` ISO 3166-1 + `EU`/`XK`) & **5,046 administrative regions** seeded.

---

## 3. Running Imports from the Admin Control Centre

1. Sign in to the hidden Admin portal (`/<admin_portal_slug>/login`) with `encyclopedia.import` permission (`editor`, `admin`, or `superadmin`).
2. Open **Global Events & Festivals** (`/global-events`).
3. Click **Dry Run Preview** (`POST /api/admin/global-events/import` with `mode: "preview"`):
   - Displays total parsed records across V1, V2, V3, and V4.
   - Summarizes new records, duplicates merged, updated records, conflicts, and items needing manual review.
4. Click **Approve & Import Batch** (`mode: "commit"`):
   - Upserts countries, regions, districts (`public.countries`, `administrative_regions`, `districts`), global calendars, and `calendar_events`.
   - Computes annual `calendar_event_instances` for configured years (preserving movable dates and sunset metadata).
   - Creates `event_import_batches` and `event_import_items` traceability logs and increments `global_calendar_version`.
5. For selective edits, retries on failed items, or CSV/JSON exports of imported records, use the batch controls in the same module.

# Encyclopedia Event Import Guide

IN NET Calendar includes an idempotent, auditable import pipeline (`src/lib/global-calendar/encyclopedia-parser.ts` and `importer.ts`) transforming all three encyclopedia source files into searchable relational records.

---

## 1. Source Files

All uploaded encyclopedia volumes are preserved verbatim in the repository under `supabase/seed/encyclopedia/`:

1. `World_Calendar_Events_Encyclopedia_V1.txt` (138,271 bytes) — Core global observances, national holidays, Indian national/state festivals, Tamil Nadu statewide and district events, movable-event rules, taxonomy, and verification guidance.
2. `World_Calendar_Events_Encyclopedia_V2_NEW_CONTENT_ONLY.txt` (221,126 bytes) — Additive worldwide coverage (US states, Canadian provinces, Australian, European, Asian, African, Latin American regional festivals, extended Indian & Tamil Nadu district festivals, additional religious systems, and duplicate-detection rules).
3. `World_Calendar_Events_Encyclopedia_V3_NEW_CONTENT_ONLY.txt` (88,522 bytes) — Additive supplemental worldwide observances, regional celebrations, and verification refinements.

Original source text snippets and volume provenance remain stored per record (`notes` / `event_import_items.raw_payload`) so historical context is never lost during normalization.

---

## 2. Deduplication & Boundary Correction Rules

During parsing (`parseAllEncyclopedias()`):

- **Canonical Event Keys (`canonical_event_id`):** Computed deterministically from normalized canonical name, country, state/province, district/county, locality, and calendar system so spelling variants do not spawn duplicates while distinct local festivals sharing a deity or date (e.g., village Mariamman festivals across different districts) remain distinct.
- **V2 / V3 Precedence Over Obsolete V1 Data:** Newer additive volumes update existing canonical records rather than creating clones.
- **Mandatory Tamil Nadu Administrative Correction:**
  Any parsed reference to **Koovagam Koothandavar Festival** is automatically enforced to:
  - **Country:** `India` (`IN`)
  - **State:** `Tamil Nadu` (`TN`)
  - **District:** `Kallakurichi` (Ulundurpet region; legacy `Villupuram` district assignment stripped)
  - **Locality:** `Koovagam`

---

## 3. Running Imports from the Admin Control Centre

1. Sign in to the hidden Admin portal (`/<admin_portal_slug>/login`) with `encyclopedia.import` permission (`editor`, `admin`, or `superadmin`).
2. Open **Global Events & Festivals** (`/global-events`).
3. Click **Dry Run Preview** (`POST /api/admin/global-events/import` with `mode: "preview"`):
   - Displays total parsed records across V1, V2, and V3.
   - Summarizes new records, duplicates merged, updated records, conflicts, and items needing manual review.
4. Click **Approve & Import Batch** (`mode: "commit"`):
   - Upserts countries, regions, districts (`public.countries`, `administrative_regions`, `districts`), global calendars, and `calendar_events`.
   - Computes annual `calendar_event_instances` for configured years (preserving movable dates and sunset metadata).
   - Creates `event_import_batches` and `event_import_items` traceability logs and increments `global_calendar_version`.
5. For selective edits, retries on failed items, or CSV/JSON exports of imported records, use the batch controls in the same module.

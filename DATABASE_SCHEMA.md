# Database Schema Reference

IN NET Calendar uses **Supabase Postgres** with **Row-Level Security (RLS)** on all user-scoped tables and **service-role** isolation on privileged administrative tables.

---

## 1. Migration Execution Order

Apply migrations sequentially in `supabase/migrations/`:

1. `0001_initial_schema.sql` — Core user/task/event/reminder/agent/AI/notification schema
2. `0002_security_hardening.sql` — RLS policy tightening & auth constraints
3. `0003_phases_2_to_10_extensions.sql` — `push_subscriptions`, `saved_filters`, `api_idempotency_keys`
4. `0004_pg_cron_schedules.sql` — `pg_cron` schedules (optional if using external Vercel/Cron)
5. `0005_role_table_grants.sql` — Role grant alignment for `authenticated` & `service_role`
6. `0006_admin_rbac_and_security.sql` — Hidden Admin Auth, 4-Tier RBAC, `system_settings`, languages
7. `0007_cms_themes_enquiries_analytics.sql` — CMS (21 types), Enquiries, 23 Themes, Analytics, SEO, Announcements, Backups, Health
8. `0008_geography_and_global_events.sql` — Location hierarchy, Global Calendars, Events, Instances, Recurrence rules, Sources, Date Claims, Encyclopedia Import batches
9. `0009_user_personalization_and_monitoring.sql` — Location preferences/history, saved travel locations, 11 layers, user activity/login/device telemetry, consent & support-access logs
10. `0010_multi_calendar_sharing_rsvp_and_sync.sql` — `user_calendars`, sharing, attendees/RSVP, templates, booking links, external calendar sync, AI KB & unanswered questions
11. `0011_storage_buckets_and_policies.sql` — `public-media`, `private-attachments`, and `system-backups` Storage buckets & policies

---

## 2. Table Inventory by Migration

### Core Workspace (`0001` & `0003`)
- `profiles`: Extended in `0009` with `username`, `profile_image_url`, `account_status`, `language`, `country_code`, `state_or_province`, `district`, `city_or_locality`, `location_source`, `onboarding_completed`, `email_verified`, `auth_providers`, `last_login_at`, `last_active_at`.
- `settings`: User preferences (`default_view` expanded in `0010` to all 9 views: `day`, `work_week`, `week`, `month`, `year`, `agenda`, `schedule`, `list`, `custom_range`, plus working hours and sound preferences).
- `categories`, `tasks`, `reminders`, `attachments`, `notifications`, `saved_filters`, `push_subscriptions`
- `events`: Extended in `0010` with `calendar_id`, `availability` (`busy`/`free`/`tentative`/`out_of_office`), `visibility` (`default`/`public`/`private`), `meeting_link`, `organizer_email`, `source_provider` (`local`/`google`/`outlook`), `source_external_id`.
- `agent_accounts`, `agent_access_links`, `api_keys`, `api_requests`, `api_idempotency_keys`, `audit_log`
- `ai_conversations`, `ai_messages`

### Administration & Security (`0006`)
- `admin_users` (protected by `hash_admin_password_on_write()` trigger and `verify_admin_password()` RPC)
- `admin_roles`, `admin_permissions`, `admin_role_permissions`
- `admin_sessions` (SHA-256 hashed session token, MFA verified flag, expiry, revocation timestamp)
- `admin_activity_logs` (append-only administrative audit trail)
- `system_settings` (singleton config storing `admin_portal_slug`, `public_home_mode`, `maintenance_mode`, `global_calendar_version`, all 13 settings JSON groups)
- `supported_languages` (`en`, `ta`, configurable active states)

### CMS, Enquiries, Themes & Analytics (`0007`)
- `content_registry` (pre-seeded with all 21 CMS content types), `content_entries` (supports EN + `ta_*` columns + `seo` JSONB + states `draft`/`review`/`published`/`scheduled`/`archived`)
- `enquiries`, `enquiry_replies`
- `theme_definitions` (pre-seeded with 23 built-in themes preserving existing app styles), `scheduled_theme_rules` (festival date/region priority rules)
- `visitor_sessions`, `visitor_events`, `seo_audit_runs`, `application_announcements`
- `system_backups`, `system_health_snapshots`

### Global Events & Geography (`0008`)
- `countries`, `administrative_regions` (`251` countries covering all `249` ISO 3166-1 entries + `EU`/`XK`, and `5,046` administrative regions seeded cleanly from Volume IV Section `W` alongside canonical `IN`/`US`/`CA`/`AU` state codes), `districts` (`38` Tamil Nadu districts), `municipalities`, `localities`, `location_timezones`
- `global_calendars`, `event_categories_global`
- `calendar_events` (canonical event definitions with geo precision, `calendar_system`, `date_rule`, `official_status`, `holiday_scope`, source URL/type/confidence)
- `calendar_event_instances` (computed annual occurrences per `(event_id, calendar_year)`, storing `local_start_date`, `local_end_date`, `sunset_start`, `confirmation_status`)
- `event_aliases`, `event_locations`, `event_sources`, `event_recurrence_rules`
- `event_date_claims` (competing source claims pending admin resolution), `event_change_history` (immutable field-level change audit with `update_scope`)
- `event_import_batches`, `event_import_items` (batch preview, diff status, raw payload traceability)

### User Personalization & Monitoring (`0009`)
- `user_location_preferences`, `user_location_history`, `user_saved_locations` (travel/pinned destinations)
- `user_calendar_preferences` (toggles for all 11 independent global/regional/personal layers)
- `user_event_category_preferences`, `user_event_overrides`, `user_recommendation_preferences`
- `user_activity_logs`, `user_login_history`, `user_device_sessions`, `consent_records`
- `admin_support_access_logs` (reason-coded exceptional support inspection records)

### Calendar Parity, External Sync & AI KB (`0010`)
- `user_calendars`, `calendar_shares` (`free_busy`, `read`, `write`, `manage`, `owner`)
- `event_attendees` (`organizer`, `required`, `optional` + `rsvp_status`)
- `event_templates`, `scheduling_links` (backing public `/book/[slug]`)
- `external_calendar_connections`, `external_calendar_mappings`, `external_event_mappings`, `calendar_sync_jobs`, `calendar_sync_logs`
- `ai_knowledge_base` (admin-verified Q&A + Tamil answer), `ai_unanswered_questions` (flagged queries awaiting resolution)

---

## 3. Supabase Storage Buckets (`0011`)

| Bucket ID | Visibility | Max File Size | Policy Rules |
| --- | --- | --- | --- |
| `public-media` | Public | 10 MB | Public read for CMS images, favicons, branding; writes via admin `/api/storage/upload` |
| `private-attachments` | Private | 10 MB | Owner-scoped folder `<user_id>/*`; enforced by admin upload quota & MIME allowlist |
| `system-backups` | Private | 50 MB | `service_role` / Superadmin downloads only |

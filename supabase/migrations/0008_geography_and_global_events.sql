-- ============================================================================
-- IN NET Calendar — Migration 0008: Geographic Hierarchy & Global Event DB
-- Supports Country -> State/Province -> District/County -> Municipality -> Locality
-- and V1 + V2 + V3 Encyclopedia canonical events, annual instances & audit history.
-- ============================================================================

-- 1. Geography Hierarchy
create table if not exists public.countries (
  code text primary key,
  iso3 text,
  name text not null,
  native_name text,
  default_timezone text not null default 'UTC',
  default_calendar_system text not null default 'gregorian',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.administrative_regions (
  id uuid primary key default gen_random_uuid(),
  country_code text not null references public.countries(code) on delete cascade,
  admin1_code text not null,
  name text not null,
  region_type text not null default 'state',
  default_timezone text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (country_code, admin1_code)
);

create table if not exists public.districts (
  id uuid primary key default gen_random_uuid(),
  country_code text not null references public.countries(code) on delete cascade,
  region_id uuid references public.administrative_regions(id) on delete cascade,
  admin2_code text not null,
  name text not null,
  active boolean not null default true,
  merged_into_id uuid references public.districts(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  unique (country_code, region_id, admin2_code)
);

create table if not exists public.municipalities (
  id uuid primary key default gen_random_uuid(),
  district_id uuid not null references public.districts(id) on delete cascade,
  admin3_code text,
  name text not null,
  municipality_type text not null default 'municipality',
  created_at timestamptz not null default now()
);

create table if not exists public.localities (
  id uuid primary key default gen_random_uuid(),
  country_code text not null references public.countries(code) on delete cascade,
  region_id uuid references public.administrative_regions(id) on delete set null,
  district_id uuid references public.districts(id) on delete set null,
  municipality_id uuid references public.municipalities(id) on delete set null,
  name text not null,
  venue_name text,
  latitude double precision,
  longitude double precision,
  time_zone text not null default 'UTC',
  created_at timestamptz not null default now()
);

create index if not exists idx_regions_country on public.administrative_regions (country_code, name);
create index if not exists idx_districts_region on public.districts (region_id, name);
create index if not exists idx_localities_geo on public.localities (country_code, region_id, district_id, name);

create table if not exists public.location_timezones (
  id uuid primary key default gen_random_uuid(),
  country_code text not null references public.countries(code) on delete cascade,
  admin1_code text,
  time_zone text not null,
  is_primary boolean not null default false
);

-- 2. Global Calendars & Taxonomy
create table if not exists public.global_calendars (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  calendar_type text not null default 'global' check (calendar_type in ('global', 'country', 'state', 'district', 'city', 'religious', 'cultural', 'observance', 'sports', 'custom')),
  default_calendar_system text not null default 'gregorian',
  country_code text references public.countries(code) on delete set null,
  region_id uuid references public.administrative_regions(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.event_categories_global (
  slug text primary key,
  name text not null,
  color text not null default '#6366f1',
  layer_key text not null,
  is_sensitive boolean not null default false,
  sort_order int not null default 0
);

insert into public.event_categories_global (slug, name, color, layer_key, is_sensitive, sort_order) values
  ('international_observance', 'International Observances', '#0ea5e9', 'international_events', false, 1),
  ('awareness_day', 'Global Awareness Days', '#06b6d4', 'global_awareness_days', false, 2),
  ('national_holiday', 'Country & National Holidays', '#ef4444', 'country_holidays', false, 3),
  ('state_holiday', 'State & Provincial Holidays', '#f97316', 'state_holidays', false, 4),
  ('district_festival', 'District Festivals', '#eab308', 'district_festivals', false, 5),
  ('city_event', 'City & Local Events', '#84cc16', 'city_festivals', false, 6),
  ('religious_festival', 'Religious & Faith Observances', '#8b5cf6', 'religious_events', true, 7),
  ('cultural_festival', 'Cultural & Heritage Festivals', '#ec4899', 'cultural_festivals', false, 8),
  ('sports_event', 'Sports & Championships', '#10b981', 'sports_entertainment', false, 9),
  ('arts_trade', 'Arts, Film & Trade Fairs', '#6366f1', 'sports_entertainment', false, 10),
  ('seasonal_astronomy', 'Seasonal & Astronomy Events', '#14b8a6', 'astronomy_seasonal', false, 11)
on conflict (slug) do nothing;

-- 3. Canonical Global Calendar Events
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  global_calendar_id uuid references public.global_calendars(id) on delete set null,
  canonical_name text not null,
  local_name text,
  alternate_names text[] not null default '{}',
  description text,
  event_family text,
  parent_event_id uuid references public.calendar_events(id) on delete set null,
  -- Geography
  country_code text references public.countries(code) on delete set null,
  admin1_code text,
  state_or_province text,
  admin2_code text,
  district_or_county text,
  admin3_code text,
  municipality text,
  locality text,
  venue text,
  latitude double precision,
  longitude double precision,
  location_precision text not null default 'country',
  time_zone text not null default 'UTC',
  -- Calendar System & Date Rule
  calendar_system text not null default 'gregorian',
  date_rule text not null,
  start_date_rule text,
  end_date_rule text,
  start_date_year int,
  end_date_year int,
  recurrence text not null default 'annual',
  recurrence_interval int not null default 1,
  date_precision text not null default 'exact',
  date_confidence text not null default 'verified',
  local_authority text,
  sunset_start boolean not null default false,
  calculation_method text,
  -- Classification
  event_type text not null default 'OTHER',
  category_slug text references public.event_categories_global(slug) on delete set null,
  official_status text not null default 'TRADITIONAL_COMMUNITY_EVENT',
  holiday_scope text not null default 'none',
  religious_tradition text,
  event_visibility text not null default 'published' check (event_visibility in ('published', 'hidden', 'draft', 'discontinued')),
  is_published boolean not null default true,
  region_tags text[] not null default '{}',
  language_tags text[] not null default '{}',
  -- Organizer & Verification
  organizer text,
  source_url text,
  source_type text,
  source_published_at date,
  source_volume text,
  verified_at timestamptz,
  verified_by uuid references public.admin_users(id) on delete set null,
  confidence text not null default 'VERIFIED_SECONDARY_SOURCE',
  notes text,
  raw_source_text text,
  valid_from date,
  valid_to date,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create trigger set_calendar_events_updated_at
  before update on public.calendar_events
  for each row execute function public.set_updated_at();

create index if not exists idx_calendar_events_geo on public.calendar_events (country_code, admin1_code, district_or_county, is_published);
create index if not exists idx_calendar_events_cat on public.calendar_events (category_slug, calendar_system);
create index if not exists idx_calendar_events_name on public.calendar_events using gin (to_tsvector('simple', coalesce(canonical_name,'') || ' ' || coalesce(description,'')));

-- 4. Computed / Verified Annual Instances
create table if not exists public.calendar_event_instances (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  calendar_year int not null,
  local_start_date date not null,
  local_end_date date not null,
  start_time time,
  end_time time,
  time_zone text not null default 'UTC',
  publication_status text not null default 'published' check (publication_status in ('published', 'hidden', 'draft', 'cancelled')),
  confirmation_status text not null default 'confirmed' check (confirmation_status in ('confirmed', 'provisional', 'traditional-window', 'organizer-pending', 'disputed')),
  source_for_this_year text,
  is_exception_override boolean not null default false,
  notes text,
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, calendar_year, local_start_date)
);

create trigger set_calendar_event_instances_updated_at
  before update on public.calendar_event_instances
  for each row execute function public.set_updated_at();

create index if not exists idx_event_instances_year_dates on public.calendar_event_instances (calendar_year, local_start_date, local_end_date, publication_status);

-- 5. Supporting Tables (Aliases, Locations, Sources, Claims, History, Imports)
create table if not exists public.event_aliases (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  alias_name text not null,
  language_code text default 'en'
);

create table if not exists public.event_locations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  country_code text references public.countries(code) on delete cascade,
  region_id uuid references public.administrative_regions(id) on delete set null,
  district_id uuid references public.districts(id) on delete set null,
  locality_id uuid references public.localities(id) on delete set null,
  is_primary boolean not null default true
);

create table if not exists public.event_sources (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.calendar_events(id) on delete cascade,
  source_title text not null,
  source_url text not null,
  source_type text,
  priority_rank int not null default 5,
  source_volume text,
  published_at date,
  checked_at timestamptz not null default now()
);

create table if not exists public.event_recurrence_rules (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  rule_type text not null,
  rrule_expression text,
  lunar_month int,
  lunar_day int,
  weekday_rule text,
  offset_days int,
  notes text
);

create table if not exists public.event_date_claims (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  calendar_year int not null,
  proposed_start_date date not null,
  proposed_end_date date not null,
  source_name text not null,
  source_url text,
  source_priority int not null default 5,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'superseded')),
  resolution_note text,
  resolved_by_admin_id uuid references public.admin_users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.event_change_history (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  instance_id uuid references public.calendar_event_instances(id) on delete set null,
  update_scope text not null check (update_scope in ('this_year', 'future_instances', 'entire_rule', 'special_exception', 'discontinue', 'create', 'delete')),
  old_value jsonb,
  new_value jsonb,
  reason text,
  admin_user_id uuid references public.admin_users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.event_import_batches (
  id uuid primary key default gen_random_uuid(),
  source_label text not null,
  volumes_included text[] not null default '{}',
  status text not null default 'preview' check (status in ('preview', 'approved', 'importing', 'completed', 'rejected', 'failed')),
  total_detected int not null default 0,
  total_new int not null default 0,
  total_duplicates int not null default 0,
  total_updated int not null default 0,
  total_conflicts int not null default 0,
  total_manual_review int not null default 0,
  total_succeeded int not null default 0,
  total_failed int not null default 0,
  summary jsonb not null default '{}'::jsonb,
  created_by_admin_id uuid references public.admin_users(id) on delete set null,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.event_import_items (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.event_import_batches(id) on delete cascade,
  event_key text not null,
  canonical_name text not null,
  action text not null check (action in ('new', 'update', 'duplicate_skipped', 'conflict', 'manual_review')),
  status text not null default 'pending' check (status in ('pending', 'imported', 'rejected', 'failed')),
  payload jsonb not null,
  conflict_detail text,
  error_message text,
  target_event_id uuid references public.calendar_events(id) on delete set null,
  created_at timestamptz not null default now()
);

-- RLS & Role Grants
alter table public.countries enable row level security;
alter table public.administrative_regions enable row level security;
alter table public.districts enable row level security;
alter table public.municipalities enable row level security;
alter table public.localities enable row level security;
alter table public.location_timezones enable row level security;
alter table public.global_calendars enable row level security;
alter table public.event_categories_global enable row level security;
alter table public.calendar_events enable row level security;
alter table public.calendar_event_instances enable row level security;
alter table public.event_aliases enable row level security;
alter table public.event_locations enable row level security;
alter table public.event_sources enable row level security;
alter table public.event_recurrence_rules enable row level security;
alter table public.event_date_claims enable row level security;
alter table public.event_change_history enable row level security;
alter table public.event_import_batches enable row level security;
alter table public.event_import_items enable row level security;

grant select on table
  public.countries,
  public.administrative_regions,
  public.districts,
  public.municipalities,
  public.localities,
  public.location_timezones,
  public.global_calendars,
  public.event_categories_global,
  public.calendar_events,
  public.calendar_event_instances,
  public.event_aliases,
  public.event_locations,
  public.event_sources,
  public.event_recurrence_rules
to anon, authenticated;

revoke all on table
  public.event_date_claims,
  public.event_change_history,
  public.event_import_batches,
  public.event_import_items
from anon, authenticated;

grant all privileges on table
  public.countries,
  public.administrative_regions,
  public.districts,
  public.municipalities,
  public.localities,
  public.location_timezones,
  public.global_calendars,
  public.event_categories_global,
  public.calendar_events,
  public.calendar_event_instances,
  public.event_aliases,
  public.event_locations,
  public.event_sources,
  public.event_recurrence_rules,
  public.event_date_claims,
  public.event_change_history,
  public.event_import_batches,
  public.event_import_items
to service_role;

create policy "countries_public_read" on public.countries for select using (active = true);
create policy "regions_public_read" on public.administrative_regions for select using (active = true);
create policy "districts_public_read" on public.districts for select using (active = true);
create policy "municipalities_public_read" on public.municipalities for select using (true);
create policy "localities_public_read" on public.localities for select using (true);
create policy "location_tz_public_read" on public.location_timezones for select using (true);
create policy "global_calendars_public_read" on public.global_calendars for select using (is_active = true);
create policy "event_categories_global_read" on public.event_categories_global for select using (true);
create policy "calendar_events_public_read" on public.calendar_events
  for select using (deleted_at is null and is_published = true and event_visibility = 'published');
create policy "calendar_event_instances_public_read" on public.calendar_event_instances
  for select using (publication_status = 'published');
create policy "event_aliases_public_read" on public.event_aliases for select using (true);
create policy "event_locations_public_read" on public.event_locations for select using (true);
create policy "event_sources_public_read" on public.event_sources for select using (true);
create policy "event_rules_public_read" on public.event_recurrence_rules for select using (true);

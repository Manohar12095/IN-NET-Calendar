-- ============================================================================
-- IN NET Calendar — Migration 0009: User Location, Personalization,
-- Consent Records, Activity Monitoring & Audited Support Access
-- ============================================================================

-- 1. Safe additive columns on public.profiles
alter table public.profiles
  add column if not exists username text,
  add column if not exists language text not null default 'en',
  add column if not exists account_status text not null default 'active' check (account_status in ('active', 'suspended', 'pending_deletion')),
  add column if not exists country_code text,
  add column if not exists state_code text,
  add column if not exists district_name text,
  add column if not exists city_name text,
  add column if not exists last_login_at timestamptz,
  add column if not exists last_active_at timestamptz,
  add column if not exists signup_source text not null default 'email',
  add column if not exists suspended_at timestamptz,
  add column if not exists suspension_reason text;

create unique index if not exists idx_profiles_username_unique
  on public.profiles (lower(username))
  where username is not null;

-- 2. User Location Preferences & History
create table if not exists public.user_location_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  country_code text references public.countries(code) on delete set null,
  country_name text,
  admin1_code text,
  state_name text,
  district_id uuid references public.districts(id) on delete set null,
  district_name text,
  city text,
  locality text,
  time_zone text not null default 'UTC',
  location_permission_status text not null default 'manual' check (location_permission_status in ('manual', 'granted', 'denied', 'skipped')),
  approx_country text,
  approx_region text,
  approx_city text,
  source_kind text not null default 'user_selected' check (source_kind in ('user_selected', 'device_assisted', 'ip_coarse')),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_location_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  country_code text,
  state_name text,
  district_name text,
  city text,
  time_zone text,
  change_source text not null default 'user',
  created_at timestamptz not null default now()
);

create table if not exists public.user_saved_locations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  country_code text references public.countries(code) on delete set null,
  country_name text,
  admin1_code text,
  state_name text,
  district_name text,
  city text,
  time_zone text not null default 'UTC',
  is_primary boolean not null default false,
  is_travel boolean not null default true,
  active_from date,
  active_to date,
  created_at timestamptz not null default now()
);

-- 3. Personalization & Calendar Layer Preferences
create table if not exists public.user_calendar_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  enabled_layers jsonb not null default '{"international_events":true,"global_awareness_days":true,"country_holidays":true,"state_holidays":true,"district_festivals":true,"city_festivals":true,"religious_events":false,"cultural_festivals":true,"sports_entertainment":false,"astronomy_seasonal":true,"user_events":true}'::jsonb,
  selected_theme_id uuid references public.theme_definitions(id) on delete set null,
  allow_festival_auto_theme boolean not null default true,
  working_hours jsonb not null default '{"start":"09:00","end":"18:00","days":[1,2,3,4,5]}'::jsonb,
  sound_enabled boolean not null default false,
  default_event_duration_min int not null default 60,
  updated_at timestamptz not null default now()
);

create table if not exists public.user_event_category_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category_slug text not null references public.event_categories_global(slug) on delete cascade,
  enabled boolean not null default true,
  notify_before_minutes int,
  unique (user_id, category_slug)
);

create table if not exists public.user_event_overrides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  global_event_id uuid not null references public.calendar_events(id) on delete cascade,
  is_hidden boolean not null default false,
  is_saved boolean not null default false,
  personal_note text,
  custom_reminder_minutes int,
  updated_at timestamptz not null default now(),
  unique (user_id, global_event_id)
);

create table if not exists public.user_recommendation_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  interested_tags text[] not null default '{}',
  excluded_tags text[] not null default '{}',
  max_recommendations int not null default 12,
  include_travel_locations boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 4. User Activity, Login History, Device Sessions & Consent Records
create table if not exists public.user_activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  activity_type text not null,
  entity_type text,
  entity_id text,
  summary text not null,
  device_label text,
  ip text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_activity_user_created on public.user_activity_logs (user_id, created_at desc);
create index if not exists idx_user_activity_type on public.user_activity_logs (activity_type, created_at desc);

create table if not exists public.user_login_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  email text,
  auth_method text not null default 'password',
  success boolean not null default true,
  suspicious boolean not null default false,
  failure_reason text,
  ip text,
  user_agent text,
  approx_location text,
  created_at timestamptz not null default now()
);

create index if not exists idx_login_history_user on public.user_login_history (user_id, created_at desc);

create table if not exists public.user_device_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_key text not null,
  device_name text,
  os_name text,
  browser_name text,
  ip text,
  approx_location text,
  last_active_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.consent_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  session_key text,
  consent_type text not null check (consent_type in ('privacy_policy', 'analytics', 'location_device', 'marketing_email', 'announcements', 'cookies_optional')),
  granted boolean not null,
  purpose text,
  policy_version text default '2026-12-22',
  ip text,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_support_access_logs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid references public.admin_users(id) on delete set null,
  target_user_id uuid not null references public.profiles(id) on delete cascade,
  scope text not null check (scope in ('calendar_events', 'tasks', 'ai_conversations', 'profile_diagnostics')),
  reason_code text not null,
  notes text,
  created_at timestamptz not null default now()
);

-- RLS & Grants
alter table public.user_location_preferences enable row level security;
alter table public.user_location_history enable row level security;
alter table public.user_saved_locations enable row level security;
alter table public.user_calendar_preferences enable row level security;
alter table public.user_event_category_preferences enable row level security;
alter table public.user_event_overrides enable row level security;
alter table public.user_recommendation_preferences enable row level security;
alter table public.user_activity_logs enable row level security;
alter table public.user_login_history enable row level security;
alter table public.user_device_sessions enable row level security;
alter table public.consent_records enable row level security;
alter table public.admin_support_access_logs enable row level security;

revoke all on table public.admin_support_access_logs from anon, authenticated;
grant all privileges on table
  public.user_location_preferences,
  public.user_location_history,
  public.user_saved_locations,
  public.user_calendar_preferences,
  public.user_event_category_preferences,
  public.user_event_overrides,
  public.user_recommendation_preferences,
  public.user_activity_logs,
  public.user_login_history,
  public.user_device_sessions,
  public.consent_records,
  public.admin_support_access_logs
to service_role;

grant select, insert, update, delete on table
  public.user_location_preferences,
  public.user_saved_locations,
  public.user_calendar_preferences,
  public.user_event_category_preferences,
  public.user_event_overrides,
  public.user_recommendation_preferences,
  public.user_device_sessions,
  public.consent_records
to authenticated;

grant select on table
  public.user_location_history,
  public.user_activity_logs,
  public.user_login_history
to authenticated;

create policy "user_loc_prefs_own" on public.user_location_preferences for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_loc_hist_own" on public.user_location_history for select using (auth.uid() = user_id);
create policy "user_saved_loc_own" on public.user_saved_locations for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_cal_prefs_own" on public.user_calendar_preferences for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_cat_prefs_own" on public.user_event_category_preferences for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_ev_overrides_own" on public.user_event_overrides for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_rec_prefs_own" on public.user_recommendation_preferences for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_activity_select_own" on public.user_activity_logs for select using (auth.uid() = user_id);
create policy "user_login_select_own" on public.user_login_history for select using (auth.uid() = user_id);
create policy "user_sessions_own" on public.user_device_sessions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "consent_records_own" on public.consent_records for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- IN NET Calendar — Migration 0010: Multi-Calendars, Sharing, Attendees/RSVP,
-- Templates, Scheduling Links, Google/Outlook Calendar Sync & AI Knowledge Base
-- ============================================================================

-- 1. Multiple User Calendars
create table if not exists public.user_calendars (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  description text,
  color text not null default '#6366f1',
  calendar_kind text not null default 'personal' check (calendar_kind in ('personal', 'work', 'college', 'business', 'family', 'birthdays', 'holidays', 'festivals', 'projects', 'travel', 'external', 'custom')),
  is_visible boolean not null default true,
  is_favorite boolean not null default false,
  is_default boolean not null default false,
  notification_config jsonb not null default '{"defaultMinutes":15,"sound":false}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create trigger set_user_calendars_updated_at
  before update on public.user_calendars
  for each row execute function public.set_updated_at();

create index if not exists idx_user_calendars_user on public.user_calendars (user_id, deleted_at);

-- Extend public.events safely for multi-calendar, availability, visibility, meeting links, source tracking
alter table public.events
  add column if not exists calendar_id uuid references public.user_calendars(id) on delete set null,
  add column if not exists availability text not null default 'busy' check (availability in ('busy', 'free', 'tentative', 'out_of_office')),
  add column if not exists visibility text not null default 'default' check (visibility in ('default', 'public', 'private')),
  add column if not exists meeting_link text,
  add column if not exists organizer_email text,
  add column if not exists source_provider text not null default 'local';

-- Extend settings default_view check to allow new Google/Outlook parity views
alter table public.settings drop constraint if exists settings_default_view_check;
alter table public.settings
  add constraint settings_default_view_check
  check (default_view in ('day', 'work_week', 'week', 'month', 'year', 'agenda', 'schedule', 'list', 'custom_range'));

-- 2. Calendar Sharing
create table if not exists public.calendar_shares (
  id uuid primary key default gen_random_uuid(),
  calendar_id uuid not null references public.user_calendars(id) on delete cascade,
  owner_user_id uuid not null references public.profiles(id) on delete cascade,
  shared_with_user_id uuid references public.profiles(id) on delete cascade,
  shared_with_email text not null,
  permission text not null default 'read' check (permission in ('free_busy', 'read', 'edit', 'manage')),
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_calendar_shares_target on public.calendar_shares (shared_with_user_id, shared_with_email, revoked_at);

-- 3. Event Attendees & RSVP
create table if not exists public.event_attendees (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  owner_user_id uuid not null references public.profiles(id) on delete cascade,
  attendee_user_id uuid references public.profiles(id) on delete set null,
  email text not null,
  name text,
  role text not null default 'required' check (role in ('organizer', 'required', 'optional')),
  rsvp_status text not null default 'pending' check (rsvp_status in ('pending', 'accepted', 'declined', 'tentative')),
  invite_token_hash text,
  invited_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (event_id, email)
);

-- 4. Event Templates & Scheduling Links
create table if not exists public.event_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  title text not null,
  description text,
  duration_minutes int not null default 60,
  location text,
  meeting_link text,
  color text,
  availability text not null default 'busy',
  created_at timestamptz not null default now()
);

create table if not exists public.scheduling_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  slug text not null unique,
  title text not null,
  description text,
  duration_minutes int not null default 30,
  calendar_id uuid references public.user_calendars(id) on delete set null,
  working_hours jsonb not null default '{"start":"09:00","end":"17:00","days":[1,2,3,4,5]}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. Independent Google Calendar & Microsoft Outlook Calendar Sync
create table if not exists public.external_calendar_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null check (provider in ('google_calendar', 'outlook_calendar')),
  account_email text not null,
  display_name text,
  secrets_enc text not null,
  scopes text,
  status text not null default 'connected' check (status in ('connected', 'error', 'revoked', 'disconnected')),
  last_sync_at timestamptz,
  last_success_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider, account_email)
);

create trigger set_ext_cal_conn_updated_at
  before update on public.external_calendar_connections
  for each row execute function public.set_updated_at();

create table if not exists public.external_calendar_mappings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  connection_id uuid not null references public.external_calendar_connections(id) on delete cascade,
  external_calendar_id text not null,
  external_calendar_name text not null,
  local_calendar_id uuid references public.user_calendars(id) on delete set null,
  sync_direction text not null default 'two_way' check (sync_direction in ('read_only', 'two_way')),
  sync_enabled boolean not null default true,
  sync_token text,
  delta_link text,
  last_synced_at timestamptz,
  last_error text,
  unique (connection_id, external_calendar_id)
);

create table if not exists public.external_event_mappings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  connection_id uuid not null references public.external_calendar_connections(id) on delete cascade,
  mapping_id uuid not null references public.external_calendar_mappings(id) on delete cascade,
  local_event_id uuid not null references public.events(id) on delete cascade,
  external_event_id text not null,
  owner_system text not null default 'local' check (owner_system in ('local', 'google_calendar', 'outlook_calendar')),
  etag text,
  last_synced_hash text,
  conflict_state text not null default 'clean' check (conflict_state in ('clean', 'conflict', 'retry')),
  last_synced_at timestamptz not null default now(),
  unique (mapping_id, external_event_id)
);

create table if not exists public.calendar_sync_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  connection_id uuid not null references public.external_calendar_connections(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'running', 'completed', 'failed')),
  pulled_count int not null default 0,
  pushed_count int not null default 0,
  conflicts_count int not null default 0,
  error_message text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.calendar_sync_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  connection_id uuid not null references public.external_calendar_connections(id) on delete cascade,
  job_id uuid references public.calendar_sync_jobs(id) on delete set null,
  level text not null default 'info' check (level in ('info', 'warn', 'error')),
  message text not null,
  detail jsonb,
  created_at timestamptz not null default now()
);

-- 6. AI Knowledge Base & Unanswered Questions
create table if not exists public.ai_knowledge_base (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  question_pattern text,
  answer_en text not null,
  answer_ta text,
  tags text[] not null default '{}',
  is_active boolean not null default true,
  source_admin_id uuid references public.admin_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_ai_kb_updated_at
  before update on public.ai_knowledge_base
  for each row execute function public.set_updated_at();

create table if not exists public.ai_unanswered_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  conversation_id uuid references public.ai_conversations(id) on delete set null,
  question text not null,
  user_language text not null default 'en',
  ai_response text,
  failure_reason text,
  confidence numeric(4,3),
  status text not null default 'unresolved' check (status in ('unresolved', 'reviewed', 'answered', 'added_to_kb')),
  kb_entry_id uuid references public.ai_knowledge_base(id) on delete set null,
  reviewed_by_admin_id uuid references public.admin_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- RLS & Grants
alter table public.user_calendars enable row level security;
alter table public.calendar_shares enable row level security;
alter table public.event_attendees enable row level security;
alter table public.event_templates enable row level security;
alter table public.scheduling_links enable row level security;
alter table public.external_calendar_connections enable row level security;
alter table public.external_calendar_mappings enable row level security;
alter table public.external_event_mappings enable row level security;
alter table public.calendar_sync_jobs enable row level security;
alter table public.calendar_sync_logs enable row level security;
alter table public.ai_knowledge_base enable row level security;
alter table public.ai_unanswered_questions enable row level security;

revoke all on table
  public.external_calendar_connections,
  public.ai_unanswered_questions
from anon, authenticated;

grant select, insert, update, delete on table
  public.user_calendars,
  public.calendar_shares,
  public.event_attendees,
  public.event_templates,
  public.scheduling_links,
  public.external_calendar_mappings,
  public.external_event_mappings
to authenticated;

grant select on table
  public.calendar_sync_jobs,
  public.calendar_sync_logs,
  public.ai_knowledge_base
to authenticated;

grant select on table public.scheduling_links to anon;

grant all privileges on table
  public.user_calendars,
  public.calendar_shares,
  public.event_attendees,
  public.event_templates,
  public.scheduling_links,
  public.external_calendar_connections,
  public.external_calendar_mappings,
  public.external_event_mappings,
  public.calendar_sync_jobs,
  public.calendar_sync_logs,
  public.ai_knowledge_base,
  public.ai_unanswered_questions
to service_role;

create policy "user_calendars_own" on public.user_calendars
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "calendar_shares_owner_or_recipient" on public.calendar_shares
  for select using (auth.uid() = owner_user_id or auth.uid() = shared_with_user_id);
create policy "calendar_shares_owner_write" on public.calendar_shares
  for all using (auth.uid() = owner_user_id) with check (auth.uid() = owner_user_id);
create policy "event_attendees_owner_or_invitee" on public.event_attendees
  for select using (auth.uid() = owner_user_id or auth.uid() = attendee_user_id);
create policy "event_attendees_owner_write" on public.event_attendees
  for all using (auth.uid() = owner_user_id) with check (auth.uid() = owner_user_id);
create policy "event_templates_own" on public.event_templates
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "scheduling_links_own" on public.scheduling_links
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "scheduling_links_public_active" on public.scheduling_links
  for select using (active = true);
create policy "ext_cal_maps_own" on public.external_calendar_mappings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "ext_ev_maps_own" on public.external_event_mappings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "cal_sync_jobs_own" on public.calendar_sync_jobs
  for select using (auth.uid() = user_id);
create policy "cal_sync_logs_own" on public.calendar_sync_logs
  for select using (auth.uid() = user_id);
create policy "ai_kb_read" on public.ai_knowledge_base
  for select using (is_active = true);

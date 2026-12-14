-- ============================================================================
-- IN NET Calendar — Initial Schema Migration (Part 5 + RLS + Indexes + Triggers)
-- Deliberate schema extensions over Part 5 (flagged per Part 7):
--   1. reminders.deleted_at timestamptz (required by Part 3 Rule 4 soft-delete)
--   2. profiles.onboarded_at timestamptz (deterministic first-login capture)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Core Tables
-- ----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  avatar_url text,
  timezone text not null default 'UTC',
  onboarded_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  week_start text not null default 'monday' check (week_start in ('monday', 'sunday', 'saturday')),
  time_format text not null default '24h' check (time_format in ('12h', '24h')),
  default_view text not null default 'month' check (default_view in ('month', 'week', 'day', 'agenda')),
  accent_color text not null default '#6366f1',
  quiet_hours_start time,
  quiet_hours_end time,
  dashboard_widgets jsonb not null default '["today_tasks","upcoming","calendar_mini"]'::jsonb,
  ai_auto_apply jsonb not null default '{}'::jsonb,
  reduced_motion boolean not null default false
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  color text not null,
  icon text,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  start_at timestamptz not null,
  end_at timestamptz,
  all_day boolean not null default false,
  location text,
  category_id uuid references public.categories(id) on delete set null,
  color text,
  notes text,
  rrule text,
  rrule_exceptions timestamptz[],
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  due_at timestamptz,
  due_time_set boolean not null default false,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'completed', 'cancelled')),
  urgency text not null default 'medium' check (urgency in ('emergency', 'high', 'medium', 'low')),
  urgency_is_manual boolean not null default false,
  importance boolean not null default false,
  category_id uuid references public.categories(id) on delete set null,
  estimated_minutes int,
  parent_task_id uuid references public.tasks(id) on delete cascade,
  carried_count int not null default 0,
  rrule text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete cascade,
  event_id uuid references public.events(id) on delete cascade,
  remind_at timestamptz not null,
  offset_minutes int,
  channel text not null default 'push' check (channel in ('push', 'email', 'in_app')),
  status text not null default 'pending' check (status in ('pending', 'sent', 'snoozed', 'cancelled', 'failed')),
  snoozed_until timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete cascade,
  event_id uuid references public.events(id) on delete cascade,
  storage_path text not null,
  filename text not null,
  mime_type text,
  size_bytes bigint,
  created_at timestamptz not null default now()
);

create table if not exists public.agent_accounts (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  description text,
  self_registered boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.agent_access_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token_hash text not null,
  permissions jsonb not null default '{"read":true,"create":false,"update":false,"complete":false,"delete":false}'::jsonb,
  label text,
  expires_at timestamptz not null,
  redeemed_at timestamptz,
  redeemed_by_agent_id uuid references public.agent_accounts(id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  agent_account_id uuid references public.agent_accounts(id) on delete set null,
  name text not null,
  key_hash text not null,
  key_prefix text not null,
  created_via text not null default 'manual' check (created_via in ('manual', 'agent_access_link', 'agent_self_register')),
  permissions jsonb not null default '{"read":true,"create":false,"update":false,"complete":false,"delete":false}'::jsonb,
  expires_at timestamptz,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.api_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  api_key_id uuid references public.api_keys(id) on delete set null,
  method text not null,
  path text not null,
  status_code int not null,
  ip text,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor text not null,
  api_key_id uuid references public.api_keys(id) on delete set null,
  entity_type text not null,
  entity_id uuid not null,
  action text not null,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  type text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null,
  content text,
  tool_calls jsonb,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Indexes
-- ----------------------------------------------------------------------------

create index if not exists idx_tasks_user_due on public.tasks (user_id, due_at);
create index if not exists idx_tasks_user_status on public.tasks (user_id, status);
create index if not exists idx_events_user_start on public.events (user_id, start_at);
create index if not exists idx_reminders_remind_status on public.reminders (remind_at, status);
create index if not exists idx_audit_log_user_created on public.audit_log (user_id, created_at);
create index if not exists idx_api_keys_key_prefix on public.api_keys (key_prefix);
create index if not exists idx_agent_access_links_token_hash on public.agent_access_links (token_hash);

-- ----------------------------------------------------------------------------
-- 3. Trigger Functions (updated_at + auto-provision profile/settings)
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_tasks_updated_at on public.tasks;
create trigger set_tasks_updated_at
  before update on public.tasks
  for each row
  execute function public.set_updated_at();

drop trigger if exists set_events_updated_at on public.events;
create trigger set_events_updated_at
  before update on public.events
  for each row
  execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, avatar_url, timezone, onboarded_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url',
    'UTC',
    null
  )
  on conflict (id) do nothing;

  insert into public.settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 4. Row-Level Security (RLS)
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.categories enable row level security;
alter table public.events enable row level security;
alter table public.tasks enable row level security;
alter table public.reminders enable row level security;
alter table public.attachments enable row level security;
alter table public.agent_accounts enable row level security;
alter table public.agent_access_links enable row level security;
alter table public.api_keys enable row level security;
alter table public.api_requests enable row level security;
alter table public.audit_log enable row level security;
alter table public.notifications enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;

-- profiles (uses id = auth.uid())
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = id);

-- Helper DO block for standard user_id-owned tables
do $$
declare
  tbl text;
  user_tables text[] := array[
    'settings',
    'categories',
    'events',
    'tasks',
    'reminders',
    'attachments',
    'agent_access_links',
    'api_keys',
    'api_requests',
    'audit_log',
    'notifications',
    'ai_conversations',
    'ai_messages'
  ];
begin
  foreach tbl in array user_tables loop
    execute format('drop policy if exists "%1$s_select_own" on public.%1$I', tbl);
    execute format('drop policy if exists "%1$s_insert_own" on public.%1$I', tbl);
    execute format('drop policy if exists "%1$s_update_own" on public.%1$I', tbl);
    execute format('drop policy if exists "%1$s_delete_own" on public.%1$I', tbl);

    execute format(
      'create policy "%1$s_select_own" on public.%1$I for select using (auth.uid() = user_id)',
      tbl
    );
    execute format(
      'create policy "%1$s_insert_own" on public.%1$I for insert with check (auth.uid() = user_id)',
      tbl
    );
    execute format(
      'create policy "%1$s_update_own" on public.%1$I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      tbl
    );
    execute format(
      'create policy "%1$s_delete_own" on public.%1$I for delete using (auth.uid() = user_id)',
      tbl
    );
  end loop;
end;
$$;

-- agent_accounts intentionally has RLS enabled with NO client policies:
-- only Supabase service_role can access it (Part 5 & Part 3 Rule 11).

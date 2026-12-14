-- ============================================================================
-- IN NET Calendar — Phases 2–10 Deliberate Schema Extensions (flagged per Part 7)
-- Extends Part 5 baseline with:
--   Tables:
--     1. push_subscriptions (Phase 5 Web Push VAPID device endpoints)
--     2. saved_filters (Phase 6 custom saved search filters)
--     3. api_idempotency_keys (Phase 8 Idempotency-Key persistence)
--   Columns:
--     - settings: urgency_colors, density, urgency_thresholds, ics_feed_token
--     - categories: visible
--     - tasks: rrule_exceptions, postponed_count, tags, lifecycle_history, depends_on
--     - events: task_id
--     - notifications: metadata
--     - ai_messages: metadata
-- ============================================================================

-- 1. Column extensions on existing Part 5 tables
alter table public.settings
  add column if not exists urgency_colors jsonb not null default '{"emergency":"#ef4444","high":"#f97316","medium":"#6366f1","low":"#71717a"}'::jsonb,
  add column if not exists density text not null default 'comfortable' check (density in ('compact', 'comfortable')),
  add column if not exists urgency_thresholds jsonb not null default '{"emergencyHours":6,"highHours":24,"mediumHours":72}'::jsonb,
  add column if not exists ics_feed_token text;

create unique index if not exists idx_settings_ics_feed_token
  on public.settings (ics_feed_token)
  where ics_feed_token is not null;

alter table public.categories
  add column if not exists visible boolean not null default true;

alter table public.tasks
  add column if not exists rrule_exceptions timestamptz[],
  add column if not exists postponed_count int not null default 0,
  add column if not exists tags text[] not null default '{}',
  add column if not exists lifecycle_history jsonb not null default '[]'::jsonb,
  add column if not exists depends_on uuid[] not null default '{}';

alter table public.events
  add column if not exists task_id uuid references public.tasks(id) on delete set null;

alter table public.notifications
  add column if not exists metadata jsonb not null default '{}'::jsonb;

alter table public.ai_messages
  add column if not exists metadata jsonb not null default '{}'::jsonb;

-- 2. Phase 5: Push Subscriptions
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_push_subscriptions_user_endpoint
  on public.push_subscriptions (user_id, endpoint);

alter table public.push_subscriptions enable row level security;

create policy "push_subscriptions_select_own" on public.push_subscriptions
  for select using (auth.uid() = user_id);
create policy "push_subscriptions_insert_own" on public.push_subscriptions
  for insert with check (auth.uid() = user_id);
create policy "push_subscriptions_update_own" on public.push_subscriptions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "push_subscriptions_delete_own" on public.push_subscriptions
  for delete using (auth.uid() = user_id);

-- 3. Phase 6: Saved Filters
create table if not exists public.saved_filters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  query_json jsonb not null,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.saved_filters enable row level security;

create policy "saved_filters_select_own" on public.saved_filters
  for select using (auth.uid() = user_id);
create policy "saved_filters_insert_own" on public.saved_filters
  for insert with check (auth.uid() = user_id);
create policy "saved_filters_update_own" on public.saved_filters
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "saved_filters_delete_own" on public.saved_filters
  for delete using (auth.uid() = user_id);

-- 4. Phase 8: Public API Idempotency Keys
create table if not exists public.api_idempotency_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  api_key_id uuid references public.api_keys(id) on delete cascade,
  idempotency_key text not null,
  request_path text not null,
  response_status int not null,
  response_body jsonb not null,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_api_idempotency_user_path_key
  on public.api_idempotency_keys (user_id, request_path, idempotency_key);

alter table public.api_idempotency_keys enable row level security;

create policy "api_idempotency_keys_select_own" on public.api_idempotency_keys
  for select using (auth.uid() = user_id);

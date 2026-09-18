-- Migration: 0001_initial_schema
-- Purpose: Setup IN NET Calendar core tables, RLS policies, and triggers

-- Ensure UUID extension is available
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- User Profiles
CREATE TABLE profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  avatar_url text,
  timezone text not null default 'UTC',
  created_at timestamptz not null default now()
);

-- User Settings
CREATE TABLE settings (
  user_id uuid primary key references profiles(id) on delete cascade,
  theme text not null default 'system',
  week_start text not null default 'monday',
  time_format text not null default '24h',
  default_view text not null default 'month',
  accent_color text not null default '#6366f1',
  quiet_hours_start time,
  quiet_hours_end time,
  dashboard_widgets jsonb not null default '["today_tasks","upcoming","calendar_mini"]',
  ai_auto_apply jsonb not null default '{}',
  reduced_motion boolean not null default false
);

-- Categories
CREATE TABLE categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  color text not null,
  icon text,
  created_at timestamptz not null default now()
);

-- Events
CREATE TABLE events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  description text,
  start_at timestamptz not null,
  end_at timestamptz,
  all_day boolean not null default false,
  location text,
  category_id uuid references categories(id) on delete set null,
  color text,
  notes text,
  rrule text,
  rrule_exceptions timestamptz[],
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Tasks
CREATE TABLE tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  description text,
  due_at timestamptz,
  due_time_set boolean not null default false,
  status text not null default 'todo',
  urgency text not null default 'medium',
  urgency_is_manual boolean not null default false,
  importance boolean not null default false,
  category_id uuid references categories(id) on delete set null,
  estimated_minutes int,
  parent_task_id uuid references tasks(id) on delete cascade,
  carried_count int not null default 0,
  rrule text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Reminders
CREATE TABLE reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  task_id uuid references tasks(id) on delete cascade,
  event_id uuid references events(id) on delete cascade,
  remind_at timestamptz not null,
  offset_minutes int,
  channel text not null default 'push',
  status text not null default 'pending',
  snoozed_until timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

-- Attachments
CREATE TABLE attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  task_id uuid references tasks(id) on delete cascade,
  event_id uuid references events(id) on delete cascade,
  storage_path text not null,
  filename text not null,
  mime_type text,
  size_bytes bigint,
  created_at timestamptz not null default now()
);

-- Agent Accounts
CREATE TABLE agent_accounts (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  description text,
  self_registered boolean not null default true,
  created_at timestamptz not null default now()
);

-- Agent Access Links
CREATE TABLE agent_access_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  token_hash text not null,
  permissions jsonb not null default '{"read":true,"create":false,"update":false,"complete":false,"delete":false}',
  label text,
  expires_at timestamptz not null,
  redeemed_at timestamptz,
  redeemed_by_agent_id uuid references agent_accounts(id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- API Keys
CREATE TABLE api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  agent_account_id uuid references agent_accounts(id) on delete set null,
  name text not null,
  key_hash text not null,
  key_prefix text not null,
  created_via text not null default 'manual',
  permissions jsonb not null default '{"read":true,"create":false,"update":false,"complete":false,"delete":false}',
  expires_at timestamptz,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- API Requests Log
CREATE TABLE api_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  api_key_id uuid references api_keys(id) on delete set null,
  method text not null,
  path text not null,
  status_code int not null,
  ip text,
  created_at timestamptz not null default now()
);

-- Audit Log for AI / API actions
CREATE TABLE audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  actor text not null,
  api_key_id uuid references api_keys(id) on delete set null,
  entity_type text not null,
  entity_id uuid not null,
  action text not null,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

-- Notifications
CREATE TABLE notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  body text,
  type text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- AI Conversations
CREATE TABLE ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text,
  created_at timestamptz not null default now()
);

-- AI Messages
CREATE TABLE ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references ai_conversations(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  role text not null,
  content text,
  tool_calls jsonb,
  created_at timestamptz not null default now()
);

-- Updated_at function for triggers
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER set_events_updated_at
BEFORE UPDATE ON events
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_tasks_updated_at
BEFORE UPDATE ON tasks
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Auto-create profile on auth.users insert
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  
  -- Create default settings for the new user
  INSERT INTO public.settings (user_id)
  VALUES (NEW.id);
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- INDEXES
CREATE INDEX idx_tasks_user_id_due_at ON tasks(user_id, due_at);
CREATE INDEX idx_tasks_user_id_status ON tasks(user_id, status);
CREATE INDEX idx_events_user_id_start_at ON events(user_id, start_at);
CREATE INDEX idx_reminders_remind_at_status ON reminders(remind_at, status);
CREATE INDEX idx_audit_log_user_id_created_at ON audit_log(user_id, created_at);

-- ENABLE ROW LEVEL SECURITY
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_access_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY;

-- `agent_accounts` is restricted to service-role access only; RLS enabled but no user policies
ALTER TABLE agent_accounts ENABLE ROW LEVEL SECURITY;

-- CREATE RLS POLICIES

-- profiles
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);

-- settings
CREATE POLICY "Users can view own settings" ON settings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own settings" ON settings FOR UPDATE USING (auth.uid() = user_id);

-- categories
CREATE POLICY "Users can manage own categories" ON categories USING (auth.uid() = user_id);

-- events
CREATE POLICY "Users can manage own events" ON events USING (auth.uid() = user_id);

-- tasks
CREATE POLICY "Users can manage own tasks" ON tasks USING (auth.uid() = user_id);

-- reminders
CREATE POLICY "Users can manage own reminders" ON reminders USING (auth.uid() = user_id);

-- attachments
CREATE POLICY "Users can manage own attachments" ON attachments USING (auth.uid() = user_id);

-- agent_access_links
CREATE POLICY "Users can manage own agent access links" ON agent_access_links USING (auth.uid() = user_id);

-- api_keys (self-registered agents with null user_id will fail this check)
CREATE POLICY "Users can manage own api keys" ON api_keys USING (auth.uid() = user_id);

-- api_requests
CREATE POLICY "Users can view own api requests" ON api_requests FOR SELECT USING (auth.uid() = user_id);

-- audit_log
CREATE POLICY "Users can view own audit log" ON audit_log FOR SELECT USING (auth.uid() = user_id);

-- notifications
CREATE POLICY "Users can manage own notifications" ON notifications USING (auth.uid() = user_id);

-- ai_conversations
CREATE POLICY "Users can manage own ai conversations" ON ai_conversations USING (auth.uid() = user_id);

-- ai_messages
CREATE POLICY "Users can manage own ai messages" ON ai_messages USING (auth.uid() = user_id);

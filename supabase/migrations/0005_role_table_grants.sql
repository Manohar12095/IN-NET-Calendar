-- ============================================================================
-- IN NET Calendar — Explicit Schema & Role Table Grants
-- Fixes PostgreSQL 42501 ("permission denied for table ...") when tables were
-- created in Supabase SQL Editor without default grants to `authenticated`
-- and `service_role`. Enforces least privilege alongside RLS policies.
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;

-- Strip direct table access from anonymous PostgREST callers
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

-- Full service_role access for admin routes, MCP, public API, Edge Functions, and cron
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

-- Authenticated user CRUD privileges (strictly scoped by RLS auth.uid() policies)
grant select, insert, update, delete on table
  public.profiles,
  public.settings,
  public.categories,
  public.events,
  public.tasks,
  public.reminders,
  public.attachments,
  public.agent_access_links,
  public.api_keys,
  public.notifications,
  public.ai_conversations,
  public.ai_messages,
  public.push_subscriptions,
  public.saved_filters
to authenticated;

-- Append-only / server-managed audit and idempotency tables: read-only for owner
revoke all on table
  public.audit_log,
  public.api_requests,
  public.api_idempotency_keys
from authenticated;

grant select on table
  public.audit_log,
  public.api_requests,
  public.api_idempotency_keys
to authenticated;

-- Rule 11: agent_accounts is strictly service_role only
revoke all on table public.agent_accounts from authenticated;

grant usage, select on all sequences in schema public to authenticated;

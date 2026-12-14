-- ============================================================================
-- IN NET Calendar — Security Hardening Migration
-- Makes audit_log and api_requests append-only via service_role (users can
-- SELECT their own rows for transparency, never INSERT/UPDATE/DELETE them
-- from client sessions) and tightens helper function execute privileges.
-- ============================================================================

-- audit_log: read-only for owner via RLS; writes only via service_role
drop policy if exists "audit_log_insert_own" on public.audit_log;
drop policy if exists "audit_log_update_own" on public.audit_log;
drop policy if exists "audit_log_delete_own" on public.audit_log;

-- api_requests: read-only for owner via RLS; writes only via service_role
drop policy if exists "api_requests_insert_own" on public.api_requests;
drop policy if exists "api_requests_update_own" on public.api_requests;
drop policy if exists "api_requests_delete_own" on public.api_requests;

-- Revoke public execute on trigger functions
revoke all on function public.set_updated_at() from public;
revoke all on function public.handle_new_user() from public;

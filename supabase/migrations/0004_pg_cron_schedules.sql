-- ============================================================================
-- IN NET Calendar — pg_cron Schedule Template (Phases 4 & 5)
-- Replace <PROJECT_REF> and <SERVICE_ROLE_KEY> before running in Supabase SQL
-- Editor after deploying Edge Functions `nightly-carry-forward` and
-- `dispatch-reminders`.
-- ============================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Hourly trigger for timezone-aware nightly carry-forward:
-- select cron.schedule(
--   'innet-nightly-carry-forward',
--   '0 * * * *',
--   $$
--   select net.http_post(
--     url := 'https://<PROJECT_REF>.supabase.co/functions/v1/nightly-carry-forward',
--     headers := '{"Content-Type":"application/json","Authorization":"Bearer <SERVICE_ROLE_KEY>"}'::jsonb,
--     body := '{}'::jsonb
--   );
--   $$
-- );

-- Every-minute trigger for reminder dispatch:
-- select cron.schedule(
--   'innet-dispatch-reminders',
--   '* * * * *',
--   $$
--   select net.http_post(
--     url := 'https://<PROJECT_REF>.supabase.co/functions/v1/dispatch-reminders',
--     headers := '{"Content-Type":"application/json","Authorization":"Bearer <SERVICE_ROLE_KEY>"}'::jsonb,
--     body := '{}'::jsonb
--   );
--   $$
-- );

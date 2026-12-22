-- ============================================================================
-- IN NET Calendar — Migration 0006: Hidden Admin Auth, 4-Tier RBAC, System Settings
-- Safe additive migration only. Never modifies existing tables destructively.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Admin Users (isolated from public.profiles / auth.users)
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  login_id text not null unique,
  password_hash text not null,
  display_name text not null default 'Administrator',
  email text,
  role text not null default 'viewer' check (role in ('viewer', 'editor', 'admin', 'superadmin')),
  is_active boolean not null default true,
  totp_secret_enc text,
  mfa_enabled boolean not null default false,
  mfa_recovery_hashes jsonb not null default '[]'::jsonb,
  sidebar_visibility jsonb not null default '{}'::jsonb,
  last_login_at timestamptz,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_admin_users_updated_at
  before update on public.admin_users
  for each row execute function public.set_updated_at();

-- Automatically bcrypt-hash password_hash on INSERT/UPDATE if someone edits
-- the row directly in Supabase Table Editor or SQL Editor with plaintext.
create or replace function public.hash_admin_password_on_write()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if new.password_hash is not null
     and new.password_hash <> ''
     and new.password_hash !~ '^\$2[aby]\$\d{2}\$.{53}$'
     and new.password_hash !~ '^\$argon2id\$' then
    new.password_hash := crypt(new.password_hash, gen_salt('bf', 12));
  end if;
  return new;
end;
$$;

drop trigger if exists trg_hash_admin_password on public.admin_users;
create trigger trg_hash_admin_password
  before insert or update of password_hash on public.admin_users
  for each row execute function public.hash_admin_password_on_write();

-- Server-side password verification RPC (service_role only)
create or replace function public.verify_admin_password(
  p_login_id text,
  p_plain_password text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
begin
  select password_hash into v_hash
  from public.admin_users
  where login_id = p_login_id and is_active = true
  limit 1;

  if v_hash is null then
    return false;
  end if;

  if v_hash ~ '^\$2[aby]\$' then
    return v_hash = crypt(p_plain_password, v_hash);
  end if;

  return false;
end;
$$;

revoke all on function public.hash_admin_password_on_write() from public, anon, authenticated;
revoke all on function public.verify_admin_password(text, text) from public, anon, authenticated;
grant execute on function public.verify_admin_password(text, text) to service_role;

-- 2. Roles & Granular Permissions
create table if not exists public.admin_roles (
  role text primary key check (role in ('viewer', 'editor', 'admin', 'superadmin')),
  label text not null,
  description text not null,
  rank int not null
);

create table if not exists public.admin_permissions (
  key text primary key,
  module text not null,
  description text not null
);

create table if not exists public.admin_role_permissions (
  role text not null references public.admin_roles(role) on delete cascade,
  permission_key text not null references public.admin_permissions(key) on delete cascade,
  primary key (role, permission_key)
);

-- 3. Admin Sessions & Append-Only Activity Logs
create table if not exists public.admin_sessions (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null references public.admin_users(id) on delete cascade,
  token_hash text not null unique,
  mfa_verified boolean not null default false,
  ip text,
  user_agent text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_sessions_user on public.admin_sessions (admin_user_id, expires_at desc);

create table if not exists public.admin_activity_logs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid references public.admin_users(id) on delete set null,
  admin_login_id text not null,
  action text not null,
  module text not null,
  target_type text,
  target_id text,
  reason text,
  before jsonb,
  after jsonb,
  ip text,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_activity_created on public.admin_activity_logs (created_at desc);
create index if not exists idx_admin_activity_module on public.admin_activity_logs (module, created_at desc);

-- 4. Centralized System Settings (13 Groups + Secret Slug + Public Home Toggle)
create table if not exists public.system_settings (
  key text primary key default 'default',
  admin_portal_slug text not null default 'innet-hq-portal',
  public_home_mode text not null default 'cms_home' check (public_home_mode in ('cms_home', 'redirect_login')),
  maintenance_mode jsonb not null default '{"enabled":false,"message":"IN NET Calendar is undergoing scheduled maintenance. Please check back shortly.","expected_restore":null,"read_only":false,"scheduled_start":null,"scheduled_end":null}'::jsonb,
  business_details jsonb not null default '{"appName":"IN NET Calendar","companyName":"IN NET CREATIONS","website":"https://in-net-calendar.vercel.app","supportUrl":"https://in-net-calendar.vercel.app/contact","copyright":"IN NET CREATIONS","description":"AI-connected global personal planning & calendar intelligence platform","legalInfo":"Operated by IN NET CREATIONS"}'::jsonb,
  branding jsonb not null default '{"mainLogoUrl":"/icon.svg","altLogoUrl":"/icon.svg","faviconUrl":"/icon.svg","appIconUrl":"/icon.svg","loginArtwork":"spline","emailLogoUrl":"","socialImageUrl":""}'::jsonb,
  contact_details jsonb not null default '{"supportEmail":"innetcreations@gmail.com","contactEmail":"innetcreations@gmail.com","phone":"","supportUrl":"/contact","helpCentreUrl":"/faq"}'::jsonb,
  social_links jsonb not null default '[]'::jsonb,
  seo_defaults jsonb not null default '{"defaultTitle":"IN NET Calendar — Global Calendar Intelligence & AI Planner","titleTemplate":"%s | IN NET Calendar","defaultDescription":"Manage events, tasks, regional festivals, global holidays, reminders, and AI planning.","defaultKeywords":["calendar","AI planner","world holidays","Tamil Nadu festivals","tasks"],"googleVerification":"","bingVerification":"","analyticsId":"","enableSitemap":true,"enableRobots":true,"allowIndexing":true}'::jsonb,
  privacy_cookies jsonb not null default '{"cookieConsentEnabled":true,"analyticsConsentDefault":false,"optionalTrackingDefault":false,"retentionDays":365,"privacyPolicyUrl":"/privacy"}'::jsonb,
  visual_sound jsonb not null default '{"animationsEnabled":true,"transitionsEnabled":true,"soundEffectsEnabled":false,"notificationSoundsEnabled":false,"respectReducedMotion":true}'::jsonb,
  forms_email jsonb not null default '{"contactFormEnabled":true,"spamFilterEnabled":true,"emailProvider":"resend","fromName":"IN NET Calendar","fromEmail":"notifications@innetcalendar.app","smtpHost":"","smtpPort":587}'::jsonb,
  ai_config jsonb not null default '{"preferredProvider":"google","fallbackProvider":"anthropic","personality":"practical, concise, timezone-aware","systemInstructions":"","minConfidenceThreshold":0.6,"dailyUserLimit":100,"conversationRetentionDays":180,"disabledTopics":[]}'::jsonb,
  security_config jsonb not null default '{"minPasswordLength":8,"requireUppercase":false,"requireNumber":true,"requireAdminMfa":false,"sessionDurationHours":24,"allowPublicSignup":true,"allowGoogleAuth":true,"allowAgentAccess":true,"apiRateLimitPerMin":120,"uploadMaxBytes":5242880,"userStorageQuotaBytes":104857600,"allowedMimeTypes":["image/png","image/jpeg","image/webp","application/pdf","text/calendar","text/plain"]}'::jsonb,
  custom_code jsonb not null default '{"css":"","headScripts":"","footerScripts":"","analyticsScripts":""}'::jsonb,
  sidebar_config jsonb not null default '{"hiddenItems":[],"roleOverrides":{}}'::jsonb,
  global_calendar_version int not null default 1,
  updated_at timestamptz not null default now()
);

create trigger set_system_settings_updated_at
  before update on public.system_settings
  for each row execute function public.set_updated_at();

-- 5. Supported Languages
create table if not exists public.supported_languages (
  code text primary key,
  name text not null,
  native_name text not null,
  enabled boolean not null default true,
  is_default boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- Seed Default System Settings, Languages, Roles, Permissions & Placeholder Superadmin
insert into public.system_settings (key) values ('default') on conflict (key) do nothing;

insert into public.supported_languages (code, name, native_name, enabled, is_default, sort_order) values
  ('en', 'English', 'English', true, true, 1),
  ('ta', 'Tamil', 'தமிழ்', true, false, 2)
on conflict (code) do nothing;

insert into public.admin_roles (role, label, description, rank) values
  ('viewer', 'Viewer', 'Read-only administrative access to permitted dashboards and catalogs.', 1),
  ('editor', 'Editor', 'Manage CMS content, themes, global events, and verification records without security settings access.', 2),
  ('admin', 'Admin', 'Manage users, enquiries, events, integrations, AI knowledge base, and system settings.', 3),
  ('superadmin', 'Superadmin', 'Full unrestricted authority over roles, security centre, secret slug, backups, restore, and custom code.', 4)
on conflict (role) do nothing;

insert into public.admin_permissions (key, module, description) values
  ('dashboard.read', 'dashboard', 'View admin overview statistics and checklists'),
  ('cms.read', 'cms', 'View CMS entries across all 21 types'),
  ('cms.write', 'cms', 'Create, edit, publish, and organize CMS entries'),
  ('enquiries.read', 'enquiries', 'View user enquiries and support messages'),
  ('enquiries.manage', 'enquiries', 'Reply, assign, mark spam, or resolve enquiries'),
  ('themes.read', 'themes', 'View built-in, custom, and festival themes'),
  ('themes.manage', 'themes', 'Create, edit, activate, and schedule themes'),
  ('global_calendar.read', 'global_calendar', 'View global calendar events, instances, and sources'),
  ('global_calendar.manage', 'global_calendar', 'Create, edit, publish, delete, and propagate global events'),
  ('encyclopedia.import', 'global_calendar', 'Preview, approve, and run V1/V2/V3 encyclopedia imports'),
  ('geography.manage', 'geography', 'Manage countries, states, districts, municipalities, and localities'),
  ('analytics.read', 'analytics', 'View visitor analytics and traffic reports'),
  ('seo.manage', 'seo', 'Run SEO audits and configure SEO metadata'),
  ('users.read', 'users', 'View user profiles, locations, and summaries'),
  ('users.update', 'users', 'Edit user roles/details and issue announcements'),
  ('users.suspend', 'users', 'Suspend or restore user accounts'),
  ('users.support_access', 'users', 'Reason-coded audited inspection of user calendar/AI support context'),
  ('activity.read', 'activity', 'View real-time user activity and platform monitoring'),
  ('security.manage', 'security', 'Configure security rules, 2FA policies, and revoke sessions'),
  ('integrations.manage', 'integrations', 'Monitor and configure platform integrations'),
  ('ai.manage', 'ai', 'Configure AI provider settings, knowledge base, and unanswered questions'),
  ('settings.manage', 'settings', 'Modify general settings across the 13 configuration groups'),
  ('notifications.manage', 'notifications', 'Send global/regional announcements and manage templates'),
  ('backup.create', 'backup', 'Create and download system database snapshots'),
  ('backup.restore', 'backup', 'Restore database snapshots (Superadmin critical action)'),
  ('system.health', 'system', 'View system health, cache refresh, and database diagnostics'),
  ('admin_roles.manage', 'admin_roles', 'Manage admin accounts, roles, permissions, and sidebar visibility'),
  ('audit_logs.read', 'audit_logs', 'View append-only administrative audit logs'),
  ('custom_code.publish', 'settings', 'Publish custom CSS and header/footer scripts')
on conflict (key) do nothing;

-- Role permission mappings
insert into public.admin_role_permissions (role, permission_key)
select 'viewer', key from public.admin_permissions
where key in (
  'dashboard.read', 'cms.read', 'enquiries.read', 'themes.read',
  'global_calendar.read', 'analytics.read', 'users.read', 'activity.read',
  'system.health', 'audit_logs.read'
)
on conflict do nothing;

insert into public.admin_role_permissions (role, permission_key)
select 'editor', key from public.admin_permissions
where key in (
  'dashboard.read', 'cms.read', 'cms.write', 'enquiries.read',
  'themes.read', 'themes.manage', 'global_calendar.read', 'global_calendar.manage',
  'encyclopedia.import', 'geography.manage', 'analytics.read', 'seo.manage',
  'ai.manage', 'system.health'
)
on conflict do nothing;

insert into public.admin_role_permissions (role, permission_key)
select 'admin', key from public.admin_permissions
where key not in ('backup.restore', 'admin_roles.manage', 'custom_code.publish')
on conflict do nothing;

insert into public.admin_role_permissions (role, permission_key)
select 'superadmin', key from public.admin_permissions
on conflict do nothing;

-- Disabled placeholder superadmin account: update login_id, password_hash, and set is_active = true directly in Supabase.
insert into public.admin_users (login_id, password_hash, display_name, email, role, is_active)
values (
  'change-me-superadmin',
  'CHANGE_THIS_PASSWORD_IN_SUPABASE_BEFORE_LOGIN',
  'Super Administrator',
  'innetcreations@gmail.com',
  'superadmin',
  false
)
on conflict (login_id) do nothing;

-- RLS & Strict Grants (service_role only for admin tables)
alter table public.admin_users enable row level security;
alter table public.admin_roles enable row level security;
alter table public.admin_permissions enable row level security;
alter table public.admin_role_permissions enable row level security;
alter table public.admin_sessions enable row level security;
alter table public.admin_activity_logs enable row level security;
alter table public.system_settings enable row level security;
alter table public.supported_languages enable row level security;

revoke all on table
  public.admin_users,
  public.admin_roles,
  public.admin_permissions,
  public.admin_role_permissions,
  public.admin_sessions,
  public.admin_activity_logs,
  public.system_settings
from anon, authenticated;

grant all privileges on table
  public.admin_users,
  public.admin_roles,
  public.admin_permissions,
  public.admin_role_permissions,
  public.admin_sessions,
  public.admin_activity_logs,
  public.system_settings,
  public.supported_languages
to service_role;

grant select on table public.supported_languages to anon, authenticated;
create policy "supported_languages_public_read" on public.supported_languages
  for select using (enabled = true);

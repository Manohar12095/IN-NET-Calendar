-- ============================================================================
-- IN NET Calendar — Migration 0007: 21-Type CMS, Enquiries, 23 Themes,
-- Festival Automation, Visitor Analytics, SEO Runs, Announcements, Backups
-- ============================================================================

-- 1. Extensible Content-Type Registry (21 Types)
create table if not exists public.content_registry (
  type_key text primary key,
  label text not null,
  description text,
  schema_fields jsonb not null default '[]'::jsonb,
  supports_seo boolean not null default true,
  supports_tamil boolean not null default true,
  is_system boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.content_entries (
  id uuid primary key default gen_random_uuid(),
  content_type text not null references public.content_registry(type_key) on delete restrict,
  title text not null,
  slug text not null,
  status text not null default 'draft' check (status in ('draft', 'review', 'published', 'scheduled', 'archived')),
  sort_order int not null default 0,
  is_hidden boolean not null default false,
  data jsonb not null default '{}'::jsonb,
  seo jsonb not null default '{}'::jsonb,
  tamil_data jsonb not null default '{}'::jsonb,
  translation_status text not null default 'none' check (translation_status in ('none', 'draft', 'reviewed', 'published')),
  scheduled_at timestamptz,
  published_at timestamptz,
  author_admin_id uuid references public.admin_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (content_type, slug)
);

create trigger set_content_entries_updated_at
  before update on public.content_entries
  for each row execute function public.set_updated_at();

create index if not exists idx_content_entries_type_status on public.content_entries (content_type, status, sort_order);

insert into public.content_registry (type_key, label, description, sort_order) values
  ('products', 'Products', 'Calendar plans, apps, or productivity offerings', 1),
  ('categories', 'Categories', 'CMS content and feature categories', 2),
  ('home_sections', 'Home-Page Sections', 'Hero, features, showcase, and CTA blocks on the public home page', 3),
  ('blog_posts', 'Blog Posts', 'Release notes, productivity guides, and festival stories', 4),
  ('custom_pages', 'Custom Pages', 'Standalone landing or informational pages at /p/[slug]', 5),
  ('faqs', 'FAQs', 'Frequently asked questions displayed at /faq', 6),
  ('gallery', 'Gallery', 'Screenshots, cultural visuals, and media showcase items', 7),
  ('testimonials', 'Testimonials', 'Customer and user stories', 8),
  ('menus', 'Menus', 'Public navigation menus and footer links', 9),
  ('announcements', 'Announcements', 'Public site banners and release notices', 10),
  ('service_areas', 'Service Areas', 'Countries, states, and regional coverage showcases', 11),
  ('keyword_landing_pages', 'Keyword Landing Pages', 'SEO-targeted regional or feature landing pages', 12),
  ('redirects', 'Redirects', 'URL redirect rules (301/302)', 13),
  ('events_festivals', 'Events & Festivals Editorial', 'Curated festival spotlights and editorial guides', 14),
  ('event_categories_taxonomies', 'Event Categories & Taxonomies', 'Global event classification metadata', 15),
  ('regional_calendar_collections', 'Regional Calendar Collections', 'Curated regional packs (e.g., Tamil Nadu, India, US States)', 16),
  ('calendar_templates', 'Calendar Templates', 'Starter schedules and academic/work templates', 17),
  ('help_articles', 'Help-Centre Articles', 'User help guides and troubleshooting walkthroughs', 18),
  ('ai_knowledge_base', 'AI Knowledge-Base Entries', 'Editorial knowledge snippets synced to the AI planner', 19),
  ('email_notification_templates', 'Email & Notification Templates', 'Reusable reminder and announcement templates', 20),
  ('integration_api_docs', 'Integration & API Documentation', 'Guides for API keys, MCP, Telegram, WhatsApp, Google/Outlook', 21)
on conflict (type_key) do nothing;

-- Seed initial public home sections & FAQs so public / and /faq work out-of-the-box
insert into public.content_entries (content_type, title, slug, status, sort_order, data, seo, tamil_data, translation_status, published_at)
values
  (
    'home_sections',
    'IN NET Calendar — Global Calendar Intelligence & AI Planning',
    'hero-main',
    'published',
    1,
    '{"eyebrow":"powered by IN NET CREATIONS","heading":"One intelligent calendar for your life, region, and AI tools.","subheading":"Manage tasks with dynamic urgency, global holidays, regional festivals personalized to your state & district, multi-calendar sharing, and safe AI planning.","ctaPrimary":"Open Dashboard / Sign In","ctaSecondary":"Send an Enquiry"}'::jsonb,
    '{"seoTitle":"IN NET Calendar — Global Calendar Intelligence & AI Planner","metaDescription":"Personalized worldwide calendar with regional festivals, dynamic task urgency, Google/Outlook sync, and AI assistant."}'::jsonb,
    '{"title":"இன் நெட் நாள்காட்டி — உலகளாவிய நாள்காட்டி & AI திட்டமிடல்","description":"உங்கள் நாடு, மாநிலம் மற்றும் மாவட்டத் திருவிழாக்கள், பணிகள் மற்றும் AI உதவியாளருடன் ஒருங்கிணைந்த நாள்காட்டி."}'::jsonb,
    'published',
    now()
  ),
  (
    'faqs',
    'How does location-based calendar personalization work?',
    'location-personalization-faq',
    'published',
    1,
    '{"question":"How does location-based calendar personalization work?","answer":"During onboarding or in Settings, choose your country, state/province, district, and optional city. IN NET Calendar combines global observances, national holidays, and local regional festivals into configurable calendar layers without touching your personal events."}'::jsonb,
    '{"seoTitle":"Location Personalization FAQ"}'::jsonb,
    '{"title":"இட அடிப்படையிலான நாள்காட்டி எப்படி வேலை செய்கிறது?","body":"உங்கள் நாடு, மாநிலம் மற்றும் மாவட்டத்தைத் தேர்ந்தெடுத்தவுடன் தொடர்புடைய விடுமுறைகள் மற்றும் திருவிழாக்கள் தானாகவே தனிப்பட்ட அடுக்குகளில் காண்பிக்கப்படும்."}'::jsonb,
    'published',
    now()
  )
on conflict (content_type, slug) do nothing;

-- 2. Enquiries Inbox
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  name text not null,
  email text not null,
  subject text not null,
  message text not null,
  status text not null default 'new' check (status in ('new', 'read', 'in_progress', 'replied', 'resolved', 'spam', 'deleted')),
  assigned_admin_id uuid references public.admin_users(id) on delete set null,
  spam_score int not null default 0,
  internal_notes jsonb not null default '[]'::jsonb,
  source_page text,
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create trigger set_enquiries_updated_at
  before update on public.enquiries
  for each row execute function public.set_updated_at();

create index if not exists idx_enquiries_status_created on public.enquiries (status, created_at desc);

create table if not exists public.enquiry_replies (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  admin_user_id uuid references public.admin_users(id) on delete set null,
  body text not null,
  sent_via_email boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3. 23 Built-In + Custom Themes & Festival Theme Automation
create table if not exists public.theme_definitions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  is_builtin boolean not null default false,
  is_active boolean not null default false,
  is_default boolean not null default false,
  mode text not null default 'system' check (mode in ('light', 'dark', 'system')),
  tokens jsonb not null default '{}'::jsonb,
  created_by_admin_id uuid references public.admin_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_theme_definitions_updated_at
  before update on public.theme_definitions
  for each row execute function public.set_updated_at();

create table if not exists public.scheduled_theme_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  festival_key text,
  theme_id uuid not null references public.theme_definitions(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  country_code text,
  admin1_code text,
  city text,
  priority int not null default 10,
  auto_activate boolean not null default true,
  auto_restore boolean not null default true,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Seed 23 Built-In Themes (preserving default IN NET Indigo as active default)
insert into public.theme_definitions (slug, name, description, is_builtin, is_active, is_default, mode, tokens) values
  ('innet-indigo', 'IN NET Indigo (Default)', 'Original IN NET Calendar crisp light & deep zinc dark theme with indigo primary.', true, true, true, 'system', '{"primary":"#6366f1","secondary":"#f4f4f5","accent":"#eef2ff","background":"#fafafa","surface":"#ffffff","text":"#09090b","border":"#e4e4e7","darkPrimary":"#818cf8","darkBackground":"#09090b","darkSurface":"#111114","radius":"0.625rem","glass":true}'::jsonb),
  ('midnight-cobalt', 'Midnight Cobalt', 'Deep sapphire workspace built for late-night planning.', true, false, false, 'dark', '{"primary":"#3b82f6","secondary":"#1e293b","accent":"#1d4ed8","background":"#020617","surface":"#0f172a","text":"#f8fafc","border":"#1e293b","radius":"0.75rem","glass":true}'::jsonb),
  ('emerald-atlas', 'Emerald Atlas', 'Clean forest emerald accents on soft stone surfaces.', true, false, false, 'system', '{"primary":"#10b981","secondary":"#ecfdf5","accent":"#d1fae5","background":"#f8faf9","surface":"#ffffff","text":"#064e3b","border":"#d1d5db","radius":"0.625rem","glass":false}'::jsonb),
  ('madras-dawn', 'Madras Dawn', 'Warm terracotta and turmeric gold inspired by South Indian mornings.', true, false, false, 'light', '{"primary":"#d97706","secondary":"#fef3c7","accent":"#fde68a","background":"#fffbf2","surface":"#ffffff","text":"#292524","border":"#fed7aa","radius":"0.75rem","glass":false}'::jsonb),
  ('pongal-harvest', 'Pongal Harvest', 'Festive sugarcane green and golden saffron palette.', true, false, false, 'light', '{"primary":"#ca8a04","secondary":"#fef9c3","accent":"#dcfce7","background":"#fefce8","surface":"#ffffff","text":"#1c1917","border":"#fde047","radius":"0.75rem","glass":false}'::jsonb),
  ('diwali-luminous', 'Diwali Luminous', 'Royal purple and warm diya amber glow.', true, false, false, 'dark', '{"primary":"#f59e0b","secondary":"#3b0764","accent":"#581c87","background":"#120520","surface":"#1f0936","text":"#fef3c7","border":"#4c1d95","radius":"0.75rem","glass":true}'::jsonb),
  ('christmas-evergreen', 'Christmas Evergreen', 'Crisp winter pine green and crimson accent.', true, false, false, 'light', '{"primary":"#15803d","secondary":"#fef2f2","accent":"#fee2e2","background":"#f8faf8","surface":"#ffffff","text":"#14532d","border":"#bbf7d0","radius":"0.625rem","glass":false}'::jsonb),
  ('ramadan-crescent', 'Ramadan Crescent', 'Tranquil twilight teal and moonlit gold.', true, false, false, 'dark', '{"primary":"#14b8a6","secondary":"#134e4a","accent":"#0f766e","background":"#041819","surface":"#082729","text":"#f0fdfa","border":"#115e59","radius":"0.75rem","glass":true}'::jsonb),
  ('eid-pearl', 'Eid Pearl', 'Luminous ivory and emerald calligraphy tones.', true, false, false, 'light', '{"primary":"#059669","secondary":"#f0fdf4","accent":"#fef3c7","background":"#fdfcf7","surface":"#ffffff","text":"#064e3b","border":"#d1fae5","radius":"0.75rem","glass":false}'::jsonb),
  ('new-year-aurora', 'New Year Aurora', 'Celebratory cyan-violet aurora gradient surfaces.', true, false, false, 'dark', '{"primary":"#06b6d4","secondary":"#1e1b4b","accent":"#312e81","background":"#090915","surface":"#12122a","text":"#ecfeff","border":"#1e293b","radius":"0.875rem","glass":true}'::jsonb),
  ('valentine-rose', 'Valentine Rose', 'Soft rose quartz and berry accents.', true, false, false, 'light', '{"primary":"#e11d48","secondary":"#fff1f2","accent":"#ffe4e6","background":"#fff9fa","surface":"#ffffff","text":"#4c0519","border":"#fecdd3","radius":"0.875rem","glass":false}'::jsonb),
  ('halloween-pumpkin', 'Halloween Pumpkin', 'Obsidian night slate with vivid pumpkin orange.', true, false, false, 'dark', '{"primary":"#ea580c","secondary":"#27272a","accent":"#431407","background":"#09090b","surface":"#18181b","text":"#ffedd5","border":"#3f3f46","radius":"0.625rem","glass":true}'::jsonb),
  ('kyoto-sakura', 'Kyoto Sakura', 'Delicate cherry blossom pink and warm paper tones.', true, false, false, 'light', '{"primary":"#db2777","secondary":"#fdf2f8","accent":"#fce7f3","background":"#fffafc","surface":"#ffffff","text":"#3f1d2b","border":"#fbcfe8","radius":"0.75rem","glass":false}'::jsonb),
  ('nordic-frost', 'Nordic Frost', 'Minimal icy blue-gray Scandinavian precision.', true, false, false, 'light', '{"primary":"#0284c7","secondary":"#f0f9ff","accent":"#e0f2fe","background":"#f8fafc","surface":"#ffffff","text":"#0f172a","border":"#cbd5e1","radius":"0.5rem","glass":false}'::jsonb),
  ('obsidian-mono', 'Obsidian Monochrome', 'Pure high-contrast black and titanium gray.', true, false, false, 'dark', '{"primary":"#e4e4e7","secondary":"#27272a","accent":"#3f3f46","background":"#000000","surface":"#0a0a0c","text":"#fafafa","border":"#27272a","radius":"0.5rem","glass":false}'::jsonb),
  ('paper-minimal', 'Warm Paper Minimal', 'Distraction-free editorial cream & ink typography.', true, false, false, 'light', '{"primary":"#27272a","secondary":"#f5f5f4","accent":"#e7e5e4","background":"#fafaf9","surface":"#ffffff","text":"#1c1917","border":"#d6d3d1","radius":"0.375rem","glass":false}'::jsonb),
  ('ocean-breeze', 'Ocean Breeze', 'Coastal turquoise and seafoam clarity.', true, false, false, 'system', '{"primary":"#0d9488","secondary":"#f0fdfa","accent":"#ccfbf1","background":"#f7feff","surface":"#ffffff","text":"#134e4a","border":"#99f6e4","radius":"0.625rem","glass":true}'::jsonb),
  ('sunset-coral', 'Sunset Coral', 'Warm coral and peach twilight energy.', true, false, false, 'light', '{"primary":"#f97316","secondary":"#fff7ed","accent":"#ffedd5","background":"#fffaf5","surface":"#ffffff","text":"#431407","border":"#fed7aa","radius":"0.75rem","glass":false}'::jsonb),
  ('royal-amethyst', 'Royal Amethyst', 'Rich violet surfaces for creative professionals.', true, false, false, 'dark', '{"primary":"#a855f7","secondary":"#2e1065","accent":"#3b0764","background":"#0f071c","surface":"#190c2e","text":"#faf5ff","border":"#4c1d95","radius":"0.75rem","glass":true}'::jsonb),
  ('solar-gold', 'Solar Gold', 'High-visibility ochre and charcoal dark frame.', true, false, false, 'dark', '{"primary":"#eab308","secondary":"#27272a","accent":"#422006","background":"#0c0a09","surface":"#1c1917","text":"#fefce8","border":"#44403c","radius":"0.625rem","glass":false}'::jsonb),
  ('crimson-focus', 'Crimson Focus', 'Crisp crimson highlights with neutral slate.', true, false, false, 'light', '{"primary":"#dc2626","secondary":"#fef2f2","accent":"#fee2e2","background":"#fafafa","surface":"#ffffff","text":"#18181b","border":"#e4e4e7","radius":"0.5rem","glass":false}'::jsonb),
  ('olive-grove', 'Olive Grove', 'Earthy botanical sage and linen surfaces.', true, false, false, 'light', '{"primary":"#65a30d","secondary":"#f7fee7","accent":"#ecfccb","background":"#fbfdf7","surface":"#ffffff","text":"#1a2e05","border":"#d9f99d","radius":"0.625rem","glass":false}'::jsonb),
  ('cyber-mint', 'Cyber Mint', 'High-contrast neon mint on carbon slate.', true, false, false, 'dark', '{"primary":"#34d399","secondary":"#111827","accent":"#065f46","background":"#030712","surface":"#111827","text":"#ecfdf5","border":"#1f2937","radius":"0.625rem","glass":true}'::jsonb)
on conflict (slug) do nothing;

-- 4. Consent-Gated Visitor & Traffic Analytics
create table if not exists public.visitor_sessions (
  id uuid primary key default gen_random_uuid(),
  session_key text not null unique,
  user_id uuid references public.profiles(id) on delete set null,
  is_returning boolean not null default false,
  entry_path text,
  exit_path text,
  traffic_source text,
  device_category text,
  os_name text,
  browser_name text,
  country text,
  region text,
  city text,
  duration_seconds int not null default 0,
  page_views_count int not null default 1,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table if not exists public.visitor_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.visitor_sessions(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  path text not null,
  event_type text not null default 'page_view',
  calendar_view text,
  feature_name text,
  referrer text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_visitor_events_created on public.visitor_events (created_at desc);
create index if not exists idx_visitor_events_path on public.visitor_events (path, created_at desc);

-- 5. SEO Audit Runs
create table if not exists public.seo_audit_runs (
  id uuid primary key default gen_random_uuid(),
  target_path text not null,
  score int not null,
  checks jsonb not null default '[]'::jsonb,
  run_by_admin_id uuid references public.admin_users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 6. Admin Announcements
create table if not exists public.application_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  announcement_type text not null default 'global' check (announcement_type in ('global', 'country', 'state', 'district', 'festival', 'holiday', 'maintenance', 'emergency')),
  audience_filter jsonb not null default '{}'::jsonb,
  channels text[] not null default '{in_app}',
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'sent', 'cancelled')),
  scheduled_at timestamptz,
  sent_at timestamptz,
  delivered_count int not null default 0,
  created_by_admin_id uuid references public.admin_users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 7. System Backups & Health Snapshots
create table if not exists public.system_backups (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  backup_type text not null default 'manual' check (backup_type in ('manual', 'scheduled')),
  status text not null default 'completed' check (status in ('running', 'completed', 'failed', 'verified', 'restored')),
  table_counts jsonb not null default '{}'::jsonb,
  size_bytes bigint not null default 0,
  checksum_sha256 text not null,
  storage_path text,
  snapshot_json jsonb,
  created_by_admin_id uuid references public.admin_users(id) on delete set null,
  verified_at timestamptz,
  restored_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.system_health_snapshots (
  id uuid primary key default gen_random_uuid(),
  overall_status text not null check (overall_status in ('healthy', 'degraded', 'down')),
  checks jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- RLS & Grants
alter table public.content_registry enable row level security;
alter table public.content_entries enable row level security;
alter table public.enquiries enable row level security;
alter table public.enquiry_replies enable row level security;
alter table public.theme_definitions enable row level security;
alter table public.scheduled_theme_rules enable row level security;
alter table public.visitor_sessions enable row level security;
alter table public.visitor_events enable row level security;
alter table public.seo_audit_runs enable row level security;
alter table public.application_announcements enable row level security;
alter table public.system_backups enable row level security;
alter table public.system_health_snapshots enable row level security;

revoke all on table
  public.enquiries,
  public.enquiry_replies,
  public.visitor_sessions,
  public.visitor_events,
  public.seo_audit_runs,
  public.application_announcements,
  public.system_backups,
  public.system_health_snapshots
from anon, authenticated;

grant select on table
  public.content_registry,
  public.content_entries,
  public.theme_definitions,
  public.scheduled_theme_rules
to anon, authenticated;

grant all privileges on table
  public.content_registry,
  public.content_entries,
  public.enquiries,
  public.enquiry_replies,
  public.theme_definitions,
  public.scheduled_theme_rules,
  public.visitor_sessions,
  public.visitor_events,
  public.seo_audit_runs,
  public.application_announcements,
  public.system_backups,
  public.system_health_snapshots
to service_role;

create policy "content_registry_public_read" on public.content_registry for select using (true);
create policy "content_entries_public_published_read" on public.content_entries
  for select using (deleted_at is null and is_hidden = false and status = 'published');
create policy "theme_definitions_public_read" on public.theme_definitions for select using (true);
create policy "scheduled_theme_rules_public_read" on public.scheduled_theme_rules
  for select using (enabled = true);

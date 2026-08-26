-- Empire HQ — initial backend schema
-- Run via: supabase db push   (or paste into the SQL editor in the dashboard)
--
-- NOTE ON SECURITY: this app currently has no login system (it's a single
-- "Alex Empire" demo user), so the policies below are permissive (anon can
-- read/write). Every table already has a shape that's ready for per-user
-- scoping — once you add Supabase Auth, add a `user_id uuid references
-- auth.users` column to each table, populate it, and tighten these policies
-- to `using (auth.uid() = user_id)`. Do that before storing real users' data.

create extension if not exists "pgcrypto";

-- ── OAuth connections, one row per connected platform account ──────────────
create table public.oauth_accounts (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('youtube','instagram','facebook','tiktok')),
  account_label text,
  external_account_id text,
  access_token text,
  refresh_token text,
  expires_at timestamptz,
  scope text,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── The scheduling pipeline ─────────────────────────────────────────────────
create table public.scheduled_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  caption text,
  media_url text,
  platforms text[] not null default '{}',
  scheduled_at timestamptz not null,
  status text not null default 'scheduled'
    check (status in ('scheduled','posting','published','failed','canceled')),
  error text,
  content_item_ref bigint, -- links back to the mock ContentPage item id, if any
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Per-platform publish outcome (a post can target more than one platform).
create table public.post_publish_results (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.scheduled_posts(id) on delete cascade,
  platform text not null,
  status text not null default 'pending' check (status in ('pending','published','failed')),
  external_post_id text,
  error text,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

-- ── Analytics synced in from each platform's API ────────────────────────────
create table public.platform_analytics_daily (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  date date not null,
  views bigint not null default 0,
  engagement numeric not null default 0,
  followers_gained integer not null default 0,
  revenue numeric not null default 0,
  raw jsonb,
  synced_at timestamptz not null default now(),
  unique (platform, date)
);

-- ── Automations, persisted so they can run even when nobody's in the app ───
create table public.automations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  trigger_label text not null,       -- human-readable, shown on the card
  trigger_event text not null,       -- machine key, e.g. 'content.published'
  action_label text not null,        -- human-readable, shown on the card
  action_type text not null,         -- machine key, e.g. 'create_task'
  action_config jsonb not null default '{}',
  status text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now()
);

create table public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  automation_id uuid references public.automations(id) on delete cascade,
  event_payload jsonb,
  result text not null check (result in ('success','error')),
  detail text,
  ran_at timestamptz not null default now()
);

-- Actions like "create a task" can't reach into the browser's local task
-- list from a server-side function, so automations drop their output here;
-- the frontend subscribes via Realtime and materializes each row into local
-- state (a new task, a toast/notification, etc.) then marks it consumed.
create table public.automation_outbox (
  id uuid primary key default gen_random_uuid(),
  automation_id uuid references public.automations(id) on delete set null,
  kind text not null check (kind in ('task','notification')),
  payload jsonb not null,
  consumed boolean not null default false,
  created_at timestamptz not null default now()
);

-- ── Collaboration: comments + a real activity feed ─────────────────────────
-- Tasks/projects still live client-side (localStorage), so comments are
-- keyed by (entity_type, entity_id) matching those local numeric ids rather
-- than a foreign key.
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('task','project')),
  entity_id bigint not null,
  author_name text not null default 'Alex Empire',
  body text not null,
  mentions text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  type text not null, -- 'task' | 'project' | 'content' | 'email' | 'automation' | 'comment' | 'revenue'
  text text not null,
  detail text,
  created_at timestamptz not null default now()
);

-- ── AI feature request log (handy for debugging/costs, not required) ──────
create table public.ai_requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null, -- 'ask' | 'draft_email_reply' | 'suggest_caption'
  prompt text,
  response text,
  created_at timestamptz not null default now()
);

-- ── Row Level Security ──────────────────────────────────────────────────────
alter table public.oauth_accounts enable row level security;
alter table public.scheduled_posts enable row level security;
alter table public.post_publish_results enable row level security;
alter table public.platform_analytics_daily enable row level security;
alter table public.automations enable row level security;
alter table public.automation_runs enable row level security;
alter table public.automation_outbox enable row level security;
alter table public.comments enable row level security;
alter table public.activity_log enable row level security;
alter table public.ai_requests enable row level security;

-- Permissive single-tenant policies (see the security note at the top).
create policy "anon full access" on public.oauth_accounts for all using (true) with check (true);
create policy "anon full access" on public.scheduled_posts for all using (true) with check (true);
create policy "anon full access" on public.post_publish_results for all using (true) with check (true);
create policy "anon full access" on public.platform_analytics_daily for all using (true) with check (true);
create policy "anon full access" on public.automations for all using (true) with check (true);
create policy "anon full access" on public.automation_runs for all using (true) with check (true);
create policy "anon full access" on public.automation_outbox for all using (true) with check (true);
create policy "anon full access" on public.comments for all using (true) with check (true);
create policy "anon full access" on public.activity_log for all using (true) with check (true);
create policy "anon full access" on public.ai_requests for all using (true) with check (true);

-- ── Realtime ─────────────────────────────────────────────────────────────
alter publication supabase_realtime add table
  public.scheduled_posts,
  public.post_publish_results,
  public.comments,
  public.activity_log,
  public.automation_outbox;

-- ── Seed the four default automations so automations-run has something to
--    match against immediately after setup ─────────────────────────────────
insert into public.automations (name, trigger_label, trigger_event, action_label, action_type, action_config, status) values
  ('Email → Task', 'When an email is marked important', 'email.important', 'Create a task', 'create_task',
    '{"title_template": "Follow up: {{subject}}", "category": "Email", "priority": "high"}', 'active'),
  ('Content → Social', 'When content is published', 'content.published', 'Schedule social posts', 'schedule_social_posts',
    '{"platforms": ["instagram","facebook"]}', 'active'),
  ('Calendar → Reminder', '1 hour before client meeting', 'calendar.upcoming_meeting', 'Create reminder', 'create_reminder',
    '{}', 'active'),
  ('Revenue Alert', 'When monthly revenue increases by 20%', 'revenue.threshold', 'Send notification', 'send_notification',
    '{}', 'inactive');

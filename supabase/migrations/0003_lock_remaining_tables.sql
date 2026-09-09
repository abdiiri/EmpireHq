-- Close the same "anon full access" exposure that 0002 fixed for
-- oauth_accounts, now for the rest of the tables created in 0001_init.sql.
--
-- This drops the permissive policy on each table below and replaces it
-- with NOTHING. RLS stays enabled (it already was, from 0001), so with
-- zero policies these tables become unreachable via the anon key (and the
-- authenticated key, though this app has no auth yet) through PostgREST —
-- only the service role key (edge functions via supabaseAdmin.ts) can
-- read/write them from here on.
--
-- Proper per-team/per-user scoped policies come later, once a real
-- Empire/team data model exists. This migration only closes the current
-- exposure; it intentionally leaves these tables with no anon-reachable
-- policy at all.
--
-- oauth_accounts is NOT included here — it was already locked down in
-- 0002_lock_oauth_accounts.sql and should not be touched again.

drop policy if exists "anon full access" on public.scheduled_posts;
drop policy if exists "anon full access" on public.post_publish_results;
drop policy if exists "anon full access" on public.platform_analytics_daily;
drop policy if exists "anon full access" on public.automations;
drop policy if exists "anon full access" on public.automation_runs;
drop policy if exists "anon full access" on public.automation_outbox;
drop policy if exists "anon full access" on public.comments;
drop policy if exists "anon full access" on public.activity_log;
drop policy if exists "anon full access" on public.ai_requests;

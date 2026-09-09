-- Lock down public.oauth_accounts (contains real access_token/refresh_token
-- values) so it is no longer reachable with the anon key at all.
--
-- After this migration:
--   * public.oauth_accounts   — RLS enabled, NO policies. Only the service
--     role key (used by edge functions via supabase/functions/_shared/
--     supabaseAdmin.ts, which bypasses RLS entirely) can read/write it.
--   * public.oauth_accounts_status — a view exposing only non-sensitive
--     columns, readable by anon/authenticated, for the Settings UI to show
--     "which platforms are connected" without ever seeing tokens.

-- 1. Drop the permissive policy. RLS stays enabled with zero policies on the
--    base table, which means: no rows visible/writable via the anon or
--    authenticated Postgres roles, and no route to it through PostgREST
--    (the anon/authenticated API roles) — only the service role bypasses RLS.
drop policy if exists "anon full access" on public.oauth_accounts;

-- 2. Non-sensitive status view. Columns taken from 0001_init.sql:
--    id, platform, account_label, external_account_id, connected_at, updated_at
--    are safe. access_token, refresh_token, expires_at, and scope are excluded
--    (scope isn't secret, but it's not needed by the UI and it's adjacent
--    enough to the credential material that there's no reason to expose it).
create view public.oauth_accounts_status
  with (security_invoker = true)
  as
  select
    id,
    platform,
    account_label,
    external_account_id,
    connected_at,
    updated_at
  from public.oauth_accounts;

-- security_invoker = true (Postgres 15+ / current Supabase) makes the view
-- run with the CALLING role's permissions and RLS policies, instead of the
-- view owner's. This is the important part: WITHOUT it, views default to
-- security_invoker = false ("security definer" behavior), meaning the view
-- runs as its owner (typically postgres/the migration role, which bypasses
-- RLS) — that would silently re-expose every row of oauth_accounts,
-- including the token columns for any row, to anyone who can select from
-- the view. With security_invoker = true, the view has no special
-- privilege of its own: since the base table now has RLS enabled and no
-- policies, the view resolves to zero rows for anon/authenticated, and
-- grants below only control access to the view's column list, not a
-- backdoor around RLS.
--
-- (This also means: if oauth_accounts ever gets a real per-user RLS policy
-- later, the view will correctly inherit that row-level scoping instead of
-- leaking other users' rows — another reason security_invoker is the
-- correct choice over the legacy security-definer-style default.)

-- 3. Grant select on the view only. Nothing is granted on the base table.
grant select on public.oauth_accounts_status to anon, authenticated;

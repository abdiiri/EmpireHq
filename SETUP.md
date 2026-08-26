# Empire HQ — backend setup (Supabase only, no separate server)

Everything below is optional. The app runs exactly as before — local/mock
data, nothing broken — until you complete step 1. Every feature checks for
its own configuration and fails gracefully (a toast, not a crash) until it's
wired up, so you can do these in any order and stop at any point.

## 0. What you get, feature by feature

| Feature | Needs |
|---|---|
| Ask Empire AI, email draft replies, caption suggestions | Supabase + `ANTHROPIC_API_KEY` |
| Real content scheduling → publish pipeline | Supabase + per-platform OAuth app + a connected account |
| Live analytics | Same as above, plus the account actually having activity |
| Automations that do real things | Supabase only (works immediately after step 1 — try the "Run now" button on the Automations page) |
| Comments / @mentions / live activity feed | Supabase only |

## 1. Create the Supabase project & apply the schema

```bash
npm install -g supabase   # if you don't have the CLI yet
supabase login
supabase init             # if this repo isn't already linked
supabase link --project-ref YOUR-PROJECT-REF
supabase db push          # applies supabase/migrations/0001_init.sql
```

(Or: open the SQL editor in the Supabase dashboard and paste in
`supabase/migrations/0001_init.sql` directly — same result.)

## 2. Frontend env vars

```bash
cp .env.example .env.local
```

Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from
**Project Settings → API** in the Supabase dashboard. Restart `npm run dev`.

At this point: comments, the live activity feed, and automations' "Run now"
button all work. AI features and real publishing still need the steps below.

## 3. Deploy the Edge Functions

```bash
supabase functions deploy schedule-post run-scheduler publish-meta \
  publish-youtube publish-tiktok oauth-start oauth-callback \
  analytics-sync ai-assist automations-run
```

## 4. Secrets

```bash
cp supabase/functions/.env.example supabase/functions/.env
# fill in real values, then:
supabase secrets set --env-file supabase/functions/.env
```

At minimum, set `ANTHROPIC_API_KEY` to turn on Ask Empire AI / AI drafts /
caption suggestions immediately — no platform registration needed for that
one.

## 5. (Optional) Connect social platforms

Each of these is a separate developer-console registration; do them one at a
time, starting with whichever platform matters most to you.

**YouTube** — Google Cloud Console → new project → enable "YouTube Data
API v3" → OAuth consent screen → OAuth client (Web application) → add
`{SUPABASE_URL}/functions/v1/oauth-callback` as an authorized redirect URI →
copy Client ID/secret into `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.

**Instagram / Facebook** — Meta for Developers → new app → add the
"Facebook Login" and "Instagram Graph API" products → same redirect URI as
above → copy the App ID/secret into `META_APP_ID` / `META_APP_SECRET`. Note:
Meta requires Business verification + App Review before
`instagram_content_publish` works for accounts beyond your own test users.

**TikTok** — TikTok for Developers → new app → add the "Content Posting
API" product → same redirect URI → copy the Client Key/secret into
`TIKTOK_CLIENT_KEY` / `TIKTOK_CLIENT_SECRET`. Direct posting (rather than
posting as a private draft to the creator's inbox) requires TikTok's audit.

After registering, redeploy secrets (`supabase secrets set ...`) and go to
**Settings → Integrations** in the app to connect an account — that's real
OAuth now, not a mock toggle.

## 6. Turn on the scheduler cron

Publishing only happens when `run-scheduler` runs. Either:

```bash
supabase functions deploy run-scheduler
supabase cron schedule run-scheduler --schedule "* * * * *"
```

or call it manually / from any external cron service by POSTing (no body
needed) to `{SUPABASE_URL}/functions/v1/run-scheduler`.

Same idea for `analytics-sync` if you want analytics to refresh on a
schedule rather than only when you click "Sync live data".

## Security note

There's no login system in this app yet (it's a single "Alex Empire" demo
user), so every table's Row Level Security policy is currently permissive
(`using (true)`) — anyone with the anon key can read/write everything. That's
fine for personal/local use, but before putting real user data behind this,
add Supabase Auth, add a `user_id` column to each table, and tighten the
policies in `0001_init.sql` to `using (auth.uid() = user_id)`.

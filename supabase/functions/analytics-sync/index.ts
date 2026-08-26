// @ts-nocheck — Deno edge function
// POST /analytics-sync (no body needed) — call on a schedule (e.g. hourly)
// or on-demand from the Analytics page's "Sync live data" button.
// For every connected platform account, pulls today's basic stats and
// upserts a row into platform_analytics_daily. Each platform's real
// analytics endpoint needs a scope/product beyond basic posting access —
// see the comments below — so this degrades gracefully per-platform.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

const supabaseAdmin = () =>
  createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false } },
  )

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

const handleOptions = (req: Request): Response | null => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  return null
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

const today = () => new Date().toISOString().slice(0, 10)

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req)
  if (preflight) return preflight

  const db = supabaseAdmin()
  const { data: accounts, error } = await db.from('oauth_accounts').select('*')
  if (error) return json({ error: error.message }, 500)
  if (!accounts || accounts.length === 0) return json({ synced: 0, note: 'No connected accounts yet' })

  const results: Record<string, unknown> = {}

  for (const account of accounts) {
    try {
      if (account.platform === 'youtube') {
        // Requires the youtube.readonly scope (already requested in oauth-start)
        // plus the YouTube Analytics API enabled on the Google Cloud project.
        const res = await fetch(
          'https://youtubeanalytics.googleapis.com/v2/reports?' +
            new URLSearchParams({
              ids: 'channel==MINE',
              startDate: today(),
              endDate: today(),
              metrics: 'views,estimatedMinutesWatched,subscribersGained,estimatedRevenue',
            }),
          { headers: { Authorization: `Bearer ${account.access_token}` } },
        )
        const data = await res.json()
        const row = data?.rows?.[0] ?? [0, 0, 0, 0]
        await db.from('platform_analytics_daily').upsert(
          {
            platform: 'youtube', date: today(),
            views: row[0] ?? 0, followers_gained: row[2] ?? 0, revenue: row[3] ?? 0, raw: data,
          },
          { onConflict: 'platform,date' },
        )
        results.youtube = 'ok'
      } else if (account.platform === 'instagram') {
        // Requires instagram_manage_insights and a Business/Creator account.
        const res = await fetch(
          `https://graph.facebook.com/v19.0/${account.external_account_id}/insights?` +
            new URLSearchParams({ metric: 'impressions,reach,profile_views', period: 'day', access_token: account.access_token }),
        )
        const data = await res.json()
        const impressions = data?.data?.find((d: any) => d.name === 'impressions')?.values?.slice(-1)?.[0]?.value ?? 0
        await db.from('platform_analytics_daily').upsert(
          { platform: 'instagram', date: today(), views: impressions, raw: data },
          { onConflict: 'platform,date' },
        )
        results.instagram = 'ok'
      } else if (account.platform === 'facebook') {
        const res = await fetch(
          `https://graph.facebook.com/v19.0/${account.external_account_id}/insights?` +
            new URLSearchParams({ metric: 'page_impressions,page_engaged_users', period: 'day', access_token: account.access_token }),
        )
        const data = await res.json()
        const impressions = data?.data?.find((d: any) => d.name === 'page_impressions')?.values?.slice(-1)?.[0]?.value ?? 0
        await db.from('platform_analytics_daily').upsert(
          { platform: 'facebook', date: today(), views: impressions, raw: data },
          { onConflict: 'platform,date' },
        )
        results.facebook = 'ok'
      } else if (account.platform === 'tiktok') {
        // TikTok's user/video analytics live behind the separate "Research
        // API" / Display API products — plug in the equivalent call here
        // once that access is approved for your app.
        results.tiktok = 'skipped: requires TikTok Research/Display API access'
      }
    } catch (e) {
      results[account.platform] = `error: ${e instanceof Error ? e.message : String(e)}`
    }
  }

  return json({ synced: Object.keys(results).length, results })
})

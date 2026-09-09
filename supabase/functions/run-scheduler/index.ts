// @ts-nocheck — Deno edge function
// Meant to run on a schedule (e.g. every minute) via a Supabase Cron job:
//   supabase functions deploy run-scheduler
//   supabase cron schedule run-scheduler --schedule "* * * * *"
// Can also be called manually (POST, no body) to force a pass immediately.
//
// For each due `scheduled_posts` row: marks it 'posting', calls the
// platform-specific publish-* function for every target platform, records
// each outcome in `post_publish_results`, and rolls the post up to
// 'published' (all platforms succeeded) or 'failed' (any platform failed).
// On success, fires the 'content.published' automation event.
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

const FUNCTIONS_URL = `${Deno.env.get('SUPABASE_URL')}/functions/v1`
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

const publishFnFor = (platform: string) => {
  if (platform === 'instagram' || platform === 'facebook') return 'publish-meta'
  if (platform === 'youtube') return 'publish-youtube'
  if (platform === 'tiktok') return 'publish-tiktok'
  return null
}

const callFunction = async (name: string, payload: unknown) => {
  const res = await fetch(`${FUNCTIONS_URL}/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SERVICE_KEY}` },
    body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, data }
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req)
  if (preflight) return preflight

  const db = supabaseAdmin()
  const now = new Date().toISOString()

  const { data: due, error } = await db
    .from('scheduled_posts')
    .select('*, post_publish_results(*)')
    .eq('status', 'scheduled')
    .lte('scheduled_at', now)

  if (error) return json({ error: error.message }, 500)
  if (!due || due.length === 0) return json({ processed: 0 })

  let processed = 0
  for (const post of due) {
    await db.from('scheduled_posts').update({ status: 'posting' }).eq('id', post.id)

    const outcomes: { platform: string; ok: boolean }[] = []
    for (const platform of post.platforms as string[]) {
      const fnName = publishFnFor(platform)
      if (!fnName) {
        await db.from('post_publish_results')
          .update({ status: 'failed', error: `No publisher for platform "${platform}"` })
          .eq('post_id', post.id).eq('platform', platform)
        outcomes.push({ platform, ok: false })
        continue
      }
      const { ok, data } = await callFunction(fnName, { postId: post.id, platform })
      if (ok && data?.status === 'pending' && data?.externalPostId) {
        // Accepted by the platform but not confirmed live yet (TikTok's
        // PULL_FROM_URL is async) — check-publish-status will resolve this.
        await db.from('post_publish_results')
          .update({ status: 'processing', external_post_id: data.externalPostId })
          .eq('post_id', post.id).eq('platform', platform)
        outcomes.push({ platform, ok: true, pending: true })
      } else if (ok && data?.externalPostId) {
        await db.from('post_publish_results')
          .update({ status: 'published', external_post_id: data.externalPostId, published_at: new Date().toISOString() })
          .eq('post_id', post.id).eq('platform', platform)
        outcomes.push({ platform, ok: true, pending: false })
      } else {
        await db.from('post_publish_results')
          .update({ status: 'failed', error: data?.error ?? 'Unknown publish error' })
          .eq('post_id', post.id).eq('platform', platform)
        outcomes.push({ platform, ok: false, pending: false })
      }
    }

    const anyPending = outcomes.some(o => o.pending)
    const allOk = outcomes.every(o => o.ok)
    const anyOk = outcomes.some(o => o.ok)

    if (anyPending && allOk) {
      // Leave the post in 'posting' — check-publish-status will roll it up
      // to 'published'/'failed' once TikTok confirms the real outcome.
      processed += 1
      continue
    }

    const finalStatus = allOk ? 'published' : anyOk ? 'failed' : 'failed'
    const errorSummary = allOk ? null : `Failed on: ${outcomes.filter(o => !o.ok).map(o => o.platform).join(', ')}`

    await db.from('scheduled_posts').update({ status: finalStatus, error: errorSummary, updated_at: new Date().toISOString() }).eq('id', post.id)
    await db.from('activity_log').insert({
      type: 'content',
      text: allOk ? `Published "${post.title}"` : `Publishing "${post.title}" had errors`,
      detail: errorSummary ?? `Live on ${post.platforms.join(', ')}`,
    })

    if (allOk) {
      await callFunction('automations-run', { event: 'content.published', payload: { title: post.title, platforms: post.platforms } })
    }

    processed += 1
  }

  return json({ processed })
})

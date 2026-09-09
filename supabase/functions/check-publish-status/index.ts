// @ts-nocheck — Deno edge function
// Meant to run on a schedule (every minute) via pg_cron + pg_net, same
// pattern as run-scheduler — see supabase/CRON_SETUP.md.
//
// Polls TikTok's real status endpoint for any post_publish_results row
// still sitting at status='processing', and resolves it to 'published' or
// 'failed' based on what TikTok actually did — not what the /init call
// merely accepted. Once every platform on a scheduled_posts row has
// resolved (no more 'processing' rows), rolls the post up to its final
// status and fires the content.published automation event on success.
//
// Currently only TikTok needs this two-step check (PULL_FROM_URL is
// async). Other platforms' publish-* functions already return a final
// result synchronously.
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

// Maps TikTok's status.fetch response to our own terms.
// See: https://developers.tiktok.com/doc/content-posting-api-reference-get-video-status
const resolveTikTokStatus = (tiktokStatus: string): 'published' | 'failed' | 'processing' => {
  if (tiktokStatus === 'PUBLISH_COMPLETE') return 'published'
  if (tiktokStatus === 'FAILED') return 'failed'
  // PROCESSING_DOWNLOAD, PROCESSING_UPLOAD, SEND_TO_USER_INBOX (draft flow), etc.
  return 'processing'
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req)
  if (preflight) return preflight

  const expectedSecret = Deno.env.get('SCHEDULER_SECRET')
  const providedSecret = req.headers.get('x-scheduler-secret')
  if (!expectedSecret || providedSecret !== expectedSecret) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const db = supabaseAdmin()

  const { data: pending, error } = await db
    .from('post_publish_results')
    .select('*, scheduled_posts(id, title, platforms)')
    .eq('status', 'processing')
    .eq('platform', 'tiktok')

  if (error) return json({ error: error.message }, 500)
  if (!pending || pending.length === 0) return json({ checked: 0 })

  const { data: account } = await db
    .from('oauth_accounts').select('*').eq('platform', 'tiktok')
    .order('connected_at', { ascending: false }).limit(1).single()

  let checked = 0
  const touchedPostIds = new Set<string>()

  for (const result of pending) {
    checked += 1
    if (!account || !result.external_post_id) continue

    try {
      const res = await fetch('https://open.tiktokapis.com/v2/post/publish/status/fetch/', {
        method: 'POST',
        headers: { Authorization: `Bearer ${account.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ publish_id: result.external_post_id }),
      })
      const data = await res.json()
      if (!res.ok || data?.error?.code !== 'ok') {
        throw new Error(data?.error?.message ?? `Status check failed (${res.status})`)
      }

      const tiktokStatus = data?.data?.status
      const resolved = resolveTikTokStatus(tiktokStatus)

      if (resolved === 'published') {
        await db.from('post_publish_results')
          .update({ status: 'published', published_at: new Date().toISOString() })
          .eq('id', result.id)
        touchedPostIds.add(result.post_id)
      } else if (resolved === 'failed') {
        const failReason = data?.data?.fail_reason ?? 'TikTok reported the post failed after accepting it'
        await db.from('post_publish_results')
          .update({ status: 'failed', error: failReason })
          .eq('id', result.id)
        touchedPostIds.add(result.post_id)
      }
      // still 'processing' — leave as-is, will check again next run
    } catch (e) {
      // Don't fail the row on a transient status-check error; try again
      // next run. Only log it so persistent failures are visible.
      await db.from('activity_log').insert({
        type: 'content',
        text: `Couldn't check TikTok publish status`,
        detail: e instanceof Error ? e.message : String(e),
      })
    }
  }

  // For any scheduled_posts row we touched, check if ALL its platform
  // results have resolved (none still 'processing'). If so, roll the
  // post up to its final status, same logic as run-scheduler.
  for (const postId of touchedPostIds) {
    const { data: results } = await db
      .from('post_publish_results').select('*').eq('post_id', postId)
    if (!results || results.some(r => r.status === 'processing')) continue // still waiting on other platforms

    const allOk = results.every(r => r.status === 'published')
    const anyOk = results.some(r => r.status === 'published')
    const finalStatus = allOk || anyOk ? (allOk ? 'published' : 'failed') : 'failed'
    const errorSummary = allOk ? null : `Failed on: ${results.filter(r => r.status === 'failed').map(r => r.platform).join(', ')}`

    const { data: post } = await db.from('scheduled_posts').select('*').eq('id', postId).single()

    await db.from('scheduled_posts')
      .update({ status: finalStatus, error: errorSummary, updated_at: new Date().toISOString() })
      .eq('id', postId)
    await db.from('activity_log').insert({
      type: 'content',
      text: allOk ? `Published "${post?.title}"` : `Publishing "${post?.title}" had errors`,
      detail: errorSummary ?? `Confirmed live on ${post?.platforms?.join(', ')}`,
    })

    if (allOk) {
      await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/automations-run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}` },
        body: JSON.stringify({ event: 'content.published', payload: { title: post?.title, platforms: post?.platforms } }),
      }).catch(() => {})
    }
  }

  return json({ checked })
})

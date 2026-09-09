// @ts-nocheck — Deno edge function
// POST { postId, platform: 'tiktok' }
// Uses TikTok's Content Posting API "PULL_FROM_URL" source so TikTok fetches
// the video directly from media_url. Until your app passes TikTok's audit
// for direct posting, videos land in the creator's inbox as a draft instead
// of publishing immediately — that's a TikTok-side restriction, not a bug.
//
// IMPORTANT: TikTok's /init endpoint returning "ok" only means TikTok has
// QUEUED the video for download + processing — not that it has actually
// posted. This function returns status: 'pending' with TikTok's publish_id;
// the check-publish-status function polls TikTok's real status endpoint
// later and only then confirms success or failure. Do NOT treat a response
// from this function as confirmation the video is live on TikTok.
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

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req)
  if (preflight) return preflight
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  const { postId } = await req.json().catch(() => ({}))
  if (!postId) return json({ error: 'postId is required' }, 400)

  const db = supabaseAdmin()
  const { data: post, error: postErr } = await db.from('scheduled_posts').select('*').eq('id', postId).single()
  if (postErr || !post) return json({ error: 'Post not found' }, 404)
  if (!post.media_url) return json({ error: 'TikTok posts require a video media_url' }, 400)

  const { data: account, error: acctErr } = await db
    .from('oauth_accounts').select('*').eq('platform', 'tiktok').order('connected_at', { ascending: false }).limit(1).single()
  if (acctErr || !account) return json({ error: 'No connected TikTok account. Connect one from Settings first.' }, 400)

  try {
    const res = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
      method: 'POST',
      headers: { Authorization: `Bearer ${account.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        post_info: {
          title: post.caption ?? post.title,
          privacy_level: 'SELF_ONLY', // widen once your app has passed TikTok's content posting audit
        },
        source_info: { source: 'PULL_FROM_URL', video_url: post.media_url },
      }),
    })
    const data = await res.json()
    if (!res.ok || data?.error?.code !== 'ok') {
      throw new Error(data?.error?.message ?? `TikTok publish failed (${res.status})`)
    }
    // TikTok only confirms it has QUEUED the video here — actual success is
    // determined later by check-publish-status polling TikTok directly.
    return json({ externalPostId: data.data?.publish_id, status: 'pending' })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500)
  }
})

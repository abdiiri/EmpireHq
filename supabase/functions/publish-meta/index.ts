// @ts-nocheck — Deno edge function
// POST { postId, platform: 'instagram' | 'facebook' }
// Publishes a scheduled_posts row to Meta's Graph API using the stored
// oauth_accounts token for that platform.
//
// Instagram: two-step container publish (image/video URL required — Meta
// does not accept raw uploads here, so `media_url` must be a public URL).
// Facebook: single-step post to the Page's /feed (text) or /photos (image).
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

const GRAPH = 'https://graph.facebook.com/v19.0'

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req)
  if (preflight) return preflight
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  const { postId, platform } = await req.json().catch(() => ({}))
  if (!postId || !platform) return json({ error: 'postId and platform are required' }, 400)

  const db = supabaseAdmin()

  const { data: post, error: postErr } = await db.from('scheduled_posts').select('*').eq('id', postId).single()
  if (postErr || !post) return json({ error: 'Post not found' }, 404)

  const { data: account, error: acctErr } = await db
    .from('oauth_accounts').select('*').eq('platform', platform).order('connected_at', { ascending: false }).limit(1).single()
  if (acctErr || !account) return json({ error: `No connected ${platform} account. Connect one from Settings first.` }, 400)

  try {
    let externalPostId: string

    if (platform === 'instagram') {
      if (!post.media_url) throw new Error('Instagram posts require a public media_url (image or video URL)')
      const isVideo = /\.(mp4|mov)$/i.test(post.media_url)
      const containerRes = await fetch(`${GRAPH}/${account.external_account_id}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          [isVideo ? 'video_url' : 'image_url']: post.media_url,
          caption: post.caption ?? '',
          access_token: account.access_token,
        }),
      })
      const container = await containerRes.json()
      if (!containerRes.ok) throw new Error(container?.error?.message ?? 'Failed to create media container')

      const publishRes = await fetch(`${GRAPH}/${account.external_account_id}/media_publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creation_id: container.id, access_token: account.access_token }),
      })
      const published = await publishRes.json()
      if (!publishRes.ok) throw new Error(published?.error?.message ?? 'Failed to publish media container')
      externalPostId = published.id
    } else {
      // facebook
      const endpoint = post.media_url ? `${GRAPH}/${account.external_account_id}/photos` : `${GRAPH}/${account.external_account_id}/feed`
      const body: Record<string, string> = { access_token: account.access_token }
      if (post.media_url) body.url = post.media_url
      body.message = post.caption ?? post.title
      const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error?.message ?? 'Failed to publish to Facebook')
      externalPostId = data.post_id ?? data.id
    }

    return json({ externalPostId })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500)
  }
})

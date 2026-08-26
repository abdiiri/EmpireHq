// @ts-nocheck — Deno edge function
// POST { postId, platform: 'youtube' }
// Uploads the scheduled post's video (fetched from media_url) to YouTube via
// a resumable upload session, refreshing the stored OAuth token first if
// it's expired.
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

const refreshGoogleToken = async (refreshToken: string) => {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: Deno.env.get('GOOGLE_CLIENT_ID') ?? '',
      client_secret: Deno.env.get('GOOGLE_CLIENT_SECRET') ?? '',
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data?.error_description ?? 'Failed to refresh Google token')
  return data.access_token as string
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req)
  if (preflight) return preflight
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  const { postId } = await req.json().catch(() => ({}))
  if (!postId) return json({ error: 'postId is required' }, 400)

  const db = supabaseAdmin()
  const { data: post, error: postErr } = await db.from('scheduled_posts').select('*').eq('id', postId).single()
  if (postErr || !post) return json({ error: 'Post not found' }, 404)
  if (!post.media_url) return json({ error: 'YouTube posts require a video media_url' }, 400)

  const { data: account, error: acctErr } = await db
    .from('oauth_accounts').select('*').eq('platform', 'youtube').order('connected_at', { ascending: false }).limit(1).single()
  if (acctErr || !account) return json({ error: 'No connected YouTube account. Connect one from Settings first.' }, 400)

  try {
    let accessToken = account.access_token
    if (account.expires_at && new Date(account.expires_at) <= new Date()) {
      accessToken = await refreshGoogleToken(account.refresh_token)
      await db.from('oauth_accounts')
        .update({ access_token: accessToken, expires_at: new Date(Date.now() + 3500 * 1000).toISOString() })
        .eq('id', account.id)
    }

    const videoRes = await fetch(post.media_url)
    if (!videoRes.ok || !videoRes.body) throw new Error('Could not fetch media_url to upload')
    const videoBuffer = await videoRes.arrayBuffer()

    const metadata = {
      snippet: { title: post.title, description: post.caption ?? '' },
      status: { privacyStatus: 'public' },
    }

    const initRes = await fetch(
      'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Upload-Content-Type': 'video/*',
          'X-Upload-Content-Length': String(videoBuffer.byteLength),
        },
        body: JSON.stringify(metadata),
      },
    )
    if (!initRes.ok) throw new Error(`Failed to start resumable upload (${initRes.status})`)
    const uploadUrl = initRes.headers.get('Location')
    if (!uploadUrl) throw new Error('YouTube did not return a resumable upload URL')

    const uploadRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'video/*', 'Content-Length': String(videoBuffer.byteLength) },
      body: videoBuffer,
    })
    const uploaded = await uploadRes.json()
    if (!uploadRes.ok) throw new Error(uploaded?.error?.message ?? 'YouTube upload failed')

    return json({ externalPostId: uploaded.id })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500)
  }
})

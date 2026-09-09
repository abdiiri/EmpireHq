// @ts-nocheck — Deno edge function
// GET /oauth-start?platform=youtube|instagram|facebook|tiktok|gmail
// Returns { url } — the frontend redirects (or opens a popup to) that URL.
// The platform then redirects back to oauth-callback with a `code`.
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

const redirectUri = () => `${Deno.env.get('SUPABASE_URL')}/functions/v1/oauth-callback`

Deno.serve((req: Request) => {
  const preflight = handleOptions(req)
  if (preflight) return preflight

  const url = new URL(req.url)
  const platform = url.searchParams.get('platform')

  if (platform === 'youtube') {
    const clientId = Deno.env.get('GOOGLE_CLIENT_ID')
    if (!clientId) return json({ error: 'GOOGLE_CLIENT_ID is not set' }, 400)
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri(),
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
      state: 'youtube',
    })
    return json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params}` })
  }

  if (platform === 'gmail') {
    const clientId = Deno.env.get('GOOGLE_CLIENT_ID')
    if (!clientId) return json({ error: 'GOOGLE_CLIENT_ID is not set' }, 400)
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri(),
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      // Read-only for now — do not request gmail.send or gmail.modify.
      scope: 'https://www.googleapis.com/auth/gmail.readonly',
      state: 'gmail',
    })
    return json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params}` })
  }

  if (platform === 'instagram' || platform === 'facebook') {
    const appId = Deno.env.get('META_APP_ID')
    if (!appId) return json({ error: 'META_APP_ID is not set' }, 400)
    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: redirectUri(),
      response_type: 'code',
      scope: [
        'pages_show_list',
        'pages_manage_posts',
        'pages_read_engagement',
        'instagram_basic',
        'instagram_content_publish',
      ].join(','),
      state: platform,
    })
    return json({ url: `https://www.facebook.com/v19.0/dialog/oauth?${params}` })
  }

  if (platform === 'tiktok') {
    const key = Deno.env.get('TIKTOK_CLIENT_KEY')
    if (!key) return json({ error: 'TIKTOK_CLIENT_KEY is not set' }, 400)
    const params = new URLSearchParams({
      client_key: key,
      redirect_uri: redirectUri(),
      response_type: 'code',
      scope: 'video.publish,video.upload,user.info.basic',
      state: 'tiktok',
    })
    return json({ url: `https://www.tiktok.com/v2/auth/authorize/?${params}` })
  }

  return json({ error: `Unknown platform "${platform}"` }, 400)
})

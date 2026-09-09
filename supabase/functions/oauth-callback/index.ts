// @ts-nocheck — Deno edge function
// GET /oauth-callback?state=<platform>&code=<code>
// Exchanges the authorization code for tokens, upserts an oauth_accounts
// row, then 302-redirects the browser back into the app.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

const supabaseAdmin = () =>
  createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false } },
  )

const redirectUri = () => `${Deno.env.get('SUPABASE_URL')}/functions/v1/oauth-callback`
const appUrl = () => Deno.env.get('APP_URL') ?? 'http://localhost:5173'

const redirectToApp = (query: string) =>
  new Response(null, { status: 302, headers: { Location: `${appUrl()}/settings?${query}` } })

Deno.serve(async (req: Request) => {
  const url = new URL(req.url)
  const platform = url.searchParams.get('state')
  const code = url.searchParams.get('code')
  const err = url.searchParams.get('error')

  if (err) return redirectToApp(`oauth_error=${encodeURIComponent(err)}&platform=${platform}`)
  if (!platform || !code) return redirectToApp('oauth_error=missing_code')

  try {
    let tokenData: any
    let externalAccountId = ''

    if (platform === 'youtube') {
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: Deno.env.get('GOOGLE_CLIENT_ID') ?? '',
          client_secret: Deno.env.get('GOOGLE_CLIENT_SECRET') ?? '',
          redirect_uri: redirectUri(),
          grant_type: 'authorization_code',
        }),
      })
      tokenData = await res.json()
      if (!res.ok) throw new Error(tokenData?.error_description ?? 'Google token exchange failed')

      const chRes = await fetch('https://www.googleapis.com/youtube/v3/channels?part=id&mine=true', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      })
      const ch = await chRes.json()
      externalAccountId = ch?.items?.[0]?.id ?? ''
    } else if (platform === 'instagram' || platform === 'facebook') {
      const res = await fetch(
        `https://graph.facebook.com/v19.0/oauth/access_token?${new URLSearchParams({
          client_id: Deno.env.get('META_APP_ID') ?? '',
          client_secret: Deno.env.get('META_APP_SECRET') ?? '',
          redirect_uri: redirectUri(),
          code,
        })}`,
      )
      tokenData = await res.json()
      if (!res.ok) throw new Error(tokenData?.error?.message ?? 'Meta token exchange failed')

      // Resolve the Page (and, for Instagram, the linked IG business account).
      const pagesRes = await fetch(
        `https://graph.facebook.com/v19.0/me/accounts?access_token=${tokenData.access_token}`,
      )
      const pages = await pagesRes.json()
      const page = pages?.data?.[0]
      if (platform === 'facebook') {
        externalAccountId = page?.id ?? ''
        tokenData.access_token = page?.access_token ?? tokenData.access_token // page token, longer-lived
      } else {
        const igRes = await fetch(
          `https://graph.facebook.com/v19.0/${page?.id}?fields=instagram_business_account&access_token=${page?.access_token}`,
        )
        const ig = await igRes.json()
        externalAccountId = ig?.instagram_business_account?.id ?? ''
        tokenData.access_token = page?.access_token ?? tokenData.access_token
      }
    } else if (platform === 'gmail') {
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: Deno.env.get('GOOGLE_CLIENT_ID') ?? '',
          client_secret: Deno.env.get('GOOGLE_CLIENT_SECRET') ?? '',
          redirect_uri: redirectUri(),
          grant_type: 'authorization_code',
        }),
      })
      tokenData = await res.json()
      if (!res.ok) throw new Error(tokenData?.error_description ?? 'Google token exchange failed')

      const profileRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      })
      const profile = await profileRes.json()
      externalAccountId = profile?.emailAddress ?? ''
    } else if (platform === 'tiktok') {
      const res = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_key: Deno.env.get('TIKTOK_CLIENT_KEY') ?? '',
          client_secret: Deno.env.get('TIKTOK_CLIENT_SECRET') ?? '',
          code,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri(),
        }),
      })
      tokenData = await res.json()
      if (!res.ok) throw new Error(tokenData?.error_description ?? 'TikTok token exchange failed')
      externalAccountId = tokenData.open_id ?? ''
    } else {
      throw new Error(`Unknown platform "${platform}"`)
    }

    const db = supabaseAdmin()
    await db.from('oauth_accounts').insert({
      platform,
      external_account_id: externalAccountId,
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token ?? null,
      expires_at: tokenData.expires_in ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString() : null,
      scope: tokenData.scope ?? null,
    })
    await db.from('activity_log').insert({ type: 'automation', text: `Connected ${platform} account` })

    return redirectToApp(`connected=${platform}`)
  } catch (e) {
    return redirectToApp(`oauth_error=${encodeURIComponent(e instanceof Error ? e.message : String(e))}&platform=${platform}`)
  }
})

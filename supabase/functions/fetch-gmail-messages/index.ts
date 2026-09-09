// @ts-nocheck — Deno edge function
// GET/POST /fetch-gmail-messages (no body needed) — looks up the connected
// Gmail oauth_accounts row, refreshes the access token if it's expired, then
// pulls the ~25 most recent inbox messages (metadata only — no bodies, since
// the Inbox list view doesn't need them). Read-only: this never touches
// Gmail's send/modify endpoints.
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

const headerValue = (headers: any[], name: string) =>
  headers?.find((h: any) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? ''

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req)
  if (preflight) return preflight

  const db = supabaseAdmin()
  const { data: account, error: acctErr } = await db
    .from('oauth_accounts').select('*').eq('platform', 'gmail').order('connected_at', { ascending: false }).limit(1).single()
  if (acctErr || !account) return json({ error: 'No connected Gmail account. Connect one from Settings first.' }, 400)

  try {
    let accessToken = account.access_token
    if (account.expires_at && new Date(account.expires_at) <= new Date()) {
      accessToken = await refreshGoogleToken(account.refresh_token)
      await db.from('oauth_accounts')
        .update({ access_token: accessToken, expires_at: new Date(Date.now() + 3500 * 1000).toISOString() })
        .eq('id', account.id)
    }

    const listRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages?${new URLSearchParams({
        maxResults: '25',
        labelIds: 'INBOX',
      })}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    )
    const list = await listRes.json()
    if (!listRes.ok) throw new Error(list?.error?.message ?? 'Failed to list Gmail messages')

    const ids: string[] = (list?.messages ?? []).map((m: any) => m.id)

    const messages = await Promise.all(
      ids.map(async (id) => {
        const metaParams = new URLSearchParams({ format: 'metadata' })
        metaParams.append('metadataHeaders', 'From')
        metaParams.append('metadataHeaders', 'Subject')
        metaParams.append('metadataHeaders', 'Date')
        const metaRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?${metaParams}`,
          { headers: { Authorization: `Bearer ${accessToken}` } },
        )
        const msg = await metaRes.json()
        if (!metaRes.ok) return null

        const headers = msg?.payload?.headers ?? []
        return {
          id: msg.id,
          threadId: msg.threadId,
          from: headerValue(headers, 'From'),
          subject: headerValue(headers, 'Subject'),
          snippet: msg.snippet ?? '',
          date: headerValue(headers, 'Date'),
          // Gmail's own label is the source of truth for read/unread —
          // starred/important/category aren't mapped 1:1 from Gmail's
          // system, so those are left for the frontend to default.
          unread: (msg.labelIds ?? []).includes('UNREAD'),
        }
      }),
    )

    return json({ messages: messages.filter(Boolean) })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500)
  }
})

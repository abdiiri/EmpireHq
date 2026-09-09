// @ts-nocheck — Deno edge function
// POST { messageId: string }
// Fetches ONE Gmail message with format=full (unlike fetch-gmail-messages,
// which only pulls lightweight metadata for the inbox list). Walks Gmail's
// MIME `parts` tree, base64url-decodes the text/html and text/plain
// bodies, and returns both. The frontend is responsible for sanitizing
// the returned HTML (e.g. with DOMPurify) before rendering it — this
// function does not sanitize, it only decodes.
//
// Scope note: this uses the same gmail.readonly token already stored from
// connecting Gmail — format=full is included in that scope, no new
// consent/reconnect needed.
//
// Known limitation: inline images referenced via `cid:` (rather than a
// normal https:// URL) won't render — those are separate attachment parts
// that need their own fetch + conversion to a data URI, intentionally left
// out of this first pass since most real-world emails use regular
// external image URLs, which work here with no extra effort.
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

// Gmail encodes body data as base64url (- and _ instead of + and /, no
// padding) — standard atob() needs it converted back to base64 first.
const decodeBase64Url = (data: string): string => {
  const base64 = data.replace(/-/g, '+').replace(/_/g, '/')
  const decoded = atob(base64)
  // atob gives us a binary string — turn it into proper UTF-8 text.
  const bytes = Uint8Array.from(decoded, c => c.charCodeAt(0))
  return new TextDecoder('utf-8').decode(bytes)
}

// Gmail's payload is a tree: a message can have a single body, or a
// `parts` array (which can itself nest, e.g. multipart/alternative inside
// multipart/mixed for an email with both text and an attachment). Walk it
// and collect the first text/html and text/plain bodies we find.
const extractBodies = (payload: any): { html: string; text: string } => {
  let html = ''
  let text = ''

  const walk = (node: any) => {
    if (!node) return
    const mimeType = node.mimeType ?? ''
    const data = node.body?.data
    if (data) {
      if (mimeType === 'text/html' && !html) html = decodeBase64Url(data)
      else if (mimeType === 'text/plain' && !text) text = decodeBase64Url(data)
    }
    if (Array.isArray(node.parts)) {
      for (const part of node.parts) walk(part)
    }
  }

  walk(payload)
  return { html, text }
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req)
  if (preflight) return preflight
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  const { messageId } = await req.json().catch(() => ({}))
  if (!messageId) return json({ error: 'messageId is required' }, 400)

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

    const res = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}?format=full`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    )
    const msg = await res.json()
    if (!res.ok) throw new Error(msg?.error?.message ?? 'Failed to fetch Gmail message')

    const { html, text } = extractBodies(msg.payload)
    return json({ id: msg.id, html, text: text || msg.snippet || '' })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500)
  }
})
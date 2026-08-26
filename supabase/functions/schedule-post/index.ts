// @ts-nocheck — Deno edge function
// POST /schedule-post
// Body: { title, caption?, mediaUrl?, platforms: string[], scheduledAt: ISO string, contentItemRef?: number }
// Writes one `scheduled_posts` row + one `post_publish_results` row per
// target platform (each starts 'pending'), and logs to activity_log.
// The actual publishing happens later, in run-scheduler.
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

  let body: any
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Invalid JSON body' }, 400)
  }

  const { title, caption, mediaUrl, platforms, scheduledAt, contentItemRef } = body ?? {}
  if (!title || !Array.isArray(platforms) || platforms.length === 0 || !scheduledAt) {
    return json({ error: 'title, platforms[], and scheduledAt are required' }, 400)
  }

  const db = supabaseAdmin()

  const { data: post, error: postErr } = await db
    .from('scheduled_posts')
    .insert({
      title,
      caption: caption ?? null,
      media_url: mediaUrl ?? null,
      platforms,
      scheduled_at: scheduledAt,
      content_item_ref: contentItemRef ?? null,
      status: 'scheduled',
    })
    .select()
    .single()

  if (postErr) return json({ error: postErr.message }, 500)

  const { error: resultsErr } = await db.from('post_publish_results').insert(
    platforms.map((platform: string) => ({ post_id: post.id, platform, status: 'pending' })),
  )
  if (resultsErr) return json({ error: resultsErr.message }, 500)

  await db.from('activity_log').insert({
    type: 'content',
    text: `Scheduled "${title}"`,
    detail: `For ${platforms.join(', ')} at ${new Date(scheduledAt).toLocaleString()}`,
  })

  return json({ post })
})

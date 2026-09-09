// @ts-nocheck — Deno-only module, resolved at deploy time by the Supabase Edge
// Runtime. Not part of the Vite/tsc build for the frontend.
//
// scheduled_posts and post_publish_results lost their anon-key RLS
// policies in migration 0003_lock_remaining_tables.sql, so the frontend
// can no longer read them directly. This function runs the same query
// listScheduledPosts() used to run client-side, using the service role
// key, and hands the result back over HTTP.
import { corsHeaders, handleOptions, json } from '../_shared/cors.ts'
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts'

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req)
  if (preflight) return preflight

  const db = supabaseAdmin()

  const { data, error } = await db
    .from('scheduled_posts')
    .select('*, post_publish_results(*)')
    .order('scheduled_at', { ascending: false })
    .limit(50)

  if (error) return json({ error: error.message }, 500)

  return json(data)
})

// @ts-nocheck — Deno-only module, resolved at deploy time by the Supabase Edge
// Runtime. Not part of the Vite/tsc build for the frontend.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected automatically into
// every Edge Function's environment by the Supabase platform — no need to
// set them yourself in supabase/functions/.env.
export const supabaseAdmin = () =>
  createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false } },
  )

import { createClient, SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

// True once the person has copied .env.example to .env.local and filled in
// real values. Every Supabase-backed feature checks this before doing
// anything, so the app works exactly as before (local/mock data) when it's
// false — nothing crashes just because the backend hasn't been set up yet.
export const isBackendConfigured = Boolean(url && anonKey && !url.includes('YOUR-PROJECT-REF'))

export const supabase: SupabaseClient | null = isBackendConfigured
  ? createClient(url as string, anonKey as string)
  : null

export const functionsUrl = (name: string) => `${url}/functions/v1/${name}`

export const invokeFunction = async <T = any>(name: string, body?: unknown, method: 'POST' | 'GET' = 'POST'): Promise<T> => {
  if (!isBackendConfigured || !supabase) throw new Error('Supabase is not configured — see .env.example')
  const { data, error } = await supabase.functions.invoke(name, { body: body as any, method })
  if (error) throw error
  return data as T
}

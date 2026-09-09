import { supabase, isBackendConfigured, invokeFunction } from './supabaseClient'

export { isBackendConfigured }

// ── AI features ─────────────────────────────────────────────────────────────
export const askEmpireAI = (question: string) =>
  invokeFunction<{ text: string }>('ai-assist', { kind: 'ask', input: { question } })

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

// Multi-turn chat with Empire AI — sends the whole message history each time
// since the edge function itself is stateless between calls. `context` is an
// optional plain-text snapshot of the user's real tasks/projects/etc so the
// model can answer factual questions (counts, names, statuses) accurately
// instead of guessing or claiming it has no access to the data.
export const chatWithEmpireAI = (messages: ChatMessage[], context?: string) =>
  invokeFunction<{ text: string }>('ai-assist', { kind: 'chat', input: { messages, context } })

export const draftEmailReply = (sender: string, originalBody: string, notes?: string) =>
  invokeFunction<{ text: string }>('ai-assist', { kind: 'draft_email_reply', input: { sender, originalBody, notes } })

export const suggestCaption = (title: string, platform: string, notes?: string) =>
  invokeFunction<{ text: string }>('ai-assist', { kind: 'suggest_caption', input: { title, platform, notes } })

// ── Content scheduling pipeline ──────────────────────────────────────────────
export interface SchedulePostInput {
  title: string
  caption?: string
  mediaUrl?: string
  platforms: string[]
  scheduledAt: string // ISO datetime
  contentItemRef?: number
}
export const schedulePost = (input: SchedulePostInput) => invokeFunction('schedule-post', input)

export const listScheduledPosts = async () => {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('scheduled_posts')
    .select('*, post_publish_results(*)')
    .order('scheduled_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data
}

export const listOAuthAccounts = async () => {
  if (!supabase) return []
  const { data, error } = await supabase.from('oauth_accounts').select('*').order('connected_at', { ascending: false })
  if (error) throw error
  return data
}

export const startOAuth = async (platform: 'youtube' | 'instagram' | 'facebook' | 'tiktok' | 'gmail') => {
  const { url } = await invokeFunction<{ url: string }>(`oauth-start?platform=${platform}`, undefined, 'GET')
  // Redirect the CURRENT tab (not a new one) so the oauth-callback redirect
  // back to {APP_URL}/settings?connected=... lands here too — otherwise the
  // success/error state shows up in a separate tab and this one is left
  // showing stale "Not connected" data until manually refreshed.
  window.location.href = url
}

// ── Gmail ─────────────────────────────────────────────────────────────────
export interface GmailMessage {
  id: string
  threadId: string
  from: string
  subject: string
  snippet: string
  date: string
  unread: boolean
}
export const fetchGmailMessages = () =>
  invokeFunction<{ messages: GmailMessage[] }>('fetch-gmail-messages', undefined, 'GET')

export interface GmailMessageBody {
  id: string
  html: string
  text: string
}
export const fetchGmailMessageBody = (messageId: string) =>
  invokeFunction<GmailMessageBody>('fetch-gmail-message-body', { messageId })


// ── Analytics ────────────────────────────────────────────────────────────────
export const syncAnalytics = () => invokeFunction('analytics-sync')

export const listAnalyticsDaily = async () => {
  if (!supabase) return []
  const { data, error } = await supabase.from('platform_analytics_daily').select('*').order('date', { ascending: true })
  if (error) throw error
  return data
}

// ── Automations ──────────────────────────────────────────────────────────────
export const runAutomation = (event: string, payload?: Record<string, unknown>) =>
  invokeFunction('automations-run', { event, payload })

export const upsertAutomation = async (automation: {
  name: string; trigger_label: string; trigger_event: string; action_label: string; action_type: string; action_config?: Record<string, unknown>
}) => {
  if (!supabase) return null
  const { data, error } = await supabase.from('automations').insert(automation).select().single()
  if (error) throw error
  return data
}

export const setAutomationStatus = async (id: string, status: 'active' | 'inactive') => {
  if (!supabase) return
  await supabase.from('automations').update({ status }).eq('id', id)
}

// ── Comments / collaboration ─────────────────────────────────────────────────
export const listComments = async (entityType: 'task' | 'project', entityId: number) => {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('comments').select('*').eq('entity_type', entityType).eq('entity_id', entityId).order('created_at', { ascending: true })
  if (error) throw error
  return data
}

export const addComment = async (entityType: 'task' | 'project', entityId: number, body: string) => {
  if (!supabase) return null
  const mentions = Array.from(body.matchAll(/@(\w+)/g)).map(m => m[1])
  const { data, error } = await supabase
    .from('comments')
    .insert({ entity_type: entityType, entity_id: entityId, body, mentions })
    .select().single()
  if (error) throw error
  await supabase.from('activity_log').insert({
    type: 'comment',
    text: `New comment on ${entityType} #${entityId}`,
    detail: body.length > 80 ? body.slice(0, 80) + '…' : body,
  })
  return data
}

export const subscribeToComments = (entityType: 'task' | 'project', entityId: number, onInsert: (row: any) => void) => {
  if (!supabase) return () => {}
  const channel = supabase
    .channel(`comments-${entityType}-${entityId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments', filter: `entity_id=eq.${entityId}` }, (payload) => {
      if (payload.new.entity_type === entityType) onInsert(payload.new)
    })
    .subscribe()
  return () => { supabase!.removeChannel(channel) }
}

// ── Activity feed ────────────────────────────────────────────────────────────
export const logActivity = async (type: string, text: string, detail?: string) => {
  if (!supabase) return
  await supabase.from('activity_log').insert({ type, text, detail })
}

export const listRecentActivity = async () => {
  if (!supabase) return []
  const { data, error } = await supabase.from('activity_log').select('*').order('created_at', { ascending: false }).limit(20)
  if (error) throw error
  return data
}

export const subscribeToActivity = (onInsert: (row: any) => void) => {
  if (!supabase) return () => {}
  const channel = supabase
    .channel('activity-log-feed')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity_log' }, (payload) => onInsert(payload.new))
    .subscribe()
  return () => { supabase!.removeChannel(channel) }
}

// ── Automation outbox (server-triggered tasks/notifications) ────────────────
export const subscribeToAutomationOutbox = (onInsert: (row: any) => void) => {
  if (!supabase) return () => {}
  const channel = supabase
    .channel('automation-outbox-feed')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'automation_outbox', filter: 'consumed=eq.false' }, (payload) => onInsert(payload.new))
    .subscribe()
  return () => { supabase!.removeChannel(channel) }
}

export const markOutboxConsumed = async (id: string) => {
  if (!supabase) return
  await supabase.from('automation_outbox').update({ consumed: true }).eq('id', id)
}

export const fetchUnconsumedOutbox = async () => {
  if (!supabase) return []
  const { data, error } = await supabase.from('automation_outbox').select('*').eq('consumed', false).order('created_at', { ascending: true })
  if (error) throw error
  return data
}
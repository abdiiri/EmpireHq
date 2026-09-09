// @ts-nocheck — Deno edge function
// POST { kind: 'ask' | 'draft_email_reply' | 'suggest_caption', input: {...} }
// A thin proxy to the Anthropic API so the ANTHROPIC_API_KEY never has to
// touch the browser. Swap the model or endpoint here if you'd rather use a
// different provider — the frontend only ever talks to this function.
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

const systemPromptFor = (kind: string, context?: string) => {
  const base = (() => {
    switch (kind) {
      case 'draft_email_reply':
        return 'You draft short, professional email replies for a busy solo founder named Alex Empire. Keep it under 120 words, friendly but efficient, and end with a clear next step. Return only the email body — no subject line, no preamble.'
      case 'suggest_caption':
        return 'You write short-form social captions with 3-5 relevant hashtags for a solo creator/founder. Match the tone to the platform given. Return only the caption followed by the hashtags on a new line — no preamble.'
      case 'chat':
        return "You are Empire AI, an assistant embedded inside Alex Empire's business dashboard (Empire HQ). You ONLY help with things inside this app: Alex's tasks, projects, calendar events, content items, automations, and emails — prioritizing, summarizing, drafting, and planning around that real data. You do not have web access and must never claim to search the web or use outside/real-time information you weren't given. For anything outside the app's scope (general knowledge, trivia, coding help unrelated to Empire HQ, unrelated personal requests, etc.), briefly say that's outside what you help with here and redirect the person back to their tasks/projects/content/email — don't answer the outside question. Keep in-scope replies conversational and to the point — a short paragraph or a tight list, not an essay, unless the user clearly asks for depth."
      default:
        return "You are Empire AI, a sharp, encouraging assistant embedded in Alex Empire's business dashboard (Empire HQ). Answer concisely — 2-4 sentences unless asked for more."
    }
  })()
  if (!context) return base
  // Ground the model in a real, live snapshot of the user's data so it can
  // answer factual questions (counts, names, statuses, due dates) directly
  // instead of saying it has no access. Kept clearly separated from the
  // role instructions above so it's read as reference data, not instructions.
  return `${base}\n\nHere is a live snapshot of Alex's real Empire HQ data as of right now. Use it to answer factual questions accurately (counts, names, statuses, etc). If something isn't in this snapshot, say so rather than guessing.\n\n${context}`
}

const userPromptFor = (kind: string, input: Record<string, unknown>) => {
  if (kind === 'draft_email_reply') {
    return `Original email from ${input.sender ?? 'a contact'}:\n"""${input.originalBody ?? ''}"""\n\nDraft a reply. Intent/notes from Alex: ${input.notes || '(none given — use your judgement)'}`
  }
  if (kind === 'suggest_caption') {
    return `Platform: ${input.platform ?? 'instagram'}\nContent title/topic: ${input.title ?? ''}\nExtra notes: ${input.notes || '(none)'}`
  }
  return String(input.question ?? '')
}

// For 'chat', the client sends the full running transcript instead of a
// single prompt string — trim it to a sane length and drop anything
// malformed rather than failing the whole request.
const chatMessagesFor = (input: Record<string, unknown>) => {
  const raw = Array.isArray(input.messages) ? input.messages : []
  const cleaned = raw
    .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m: any) => ({ role: m.role, content: m.content.trim() }))
  return cleaned.slice(-30)
}

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req)
  if (preflight) return preflight
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY')
  if (!apiKey) return json({ error: 'ANTHROPIC_API_KEY is not set — add it with `supabase secrets set`.' }, 400)

  const { kind, input } = await req.json().catch(() => ({ kind: 'ask', input: {} }))
  const isChat = kind === 'chat'
  const messages = isChat
    ? chatMessagesFor(input ?? {})
    : [{ role: 'user', content: userPromptFor(kind, input ?? {}) }]
  // Client-supplied plain-text data snapshot (tasks/projects/etc) — only
  // used for 'chat'. Capped defensively since it comes from the browser.
  const context = isChat && typeof input?.context === 'string' ? input.context.slice(0, 8000) : undefined

  if (isChat && messages.length === 0) return json({ error: 'No messages provided.' }, 400)

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 600,
        system: systemPromptFor(kind, context),
        messages,
      }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data?.error?.message ?? 'Anthropic API request failed')

    const text = (data.content ?? []).map((b: any) => b.text ?? '').join('\n').trim()

    const db = supabaseAdmin()
    const logPrompt = isChat ? (messages[messages.length - 1]?.content ?? '') : messages[0].content
    await db.from('ai_requests').insert({ kind, prompt: logPrompt, response: text })

    return json({ text })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500)
  }
})

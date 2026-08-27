// @ts-nocheck — Deno edge function
// POST { kind: 'ask' | 'draft_email_reply' | 'suggest_caption', input: {...} }
// A thin proxy to the Google Gemini API so the GEMINI_API_KEY never has to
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

const systemPromptFor = (kind: string) => {
  switch (kind) {
    case 'draft_email_reply':
      return 'You draft short, professional email replies for a busy solo founder named Alex Empire. Keep it under 120 words, friendly but efficient, and end with a clear next step. Return only the email body — no subject line, no preamble.'
    case 'suggest_caption':
      return 'You write short-form social captions with 3-5 relevant hashtags for a solo creator/founder. Match the tone to the platform given. Return only the caption followed by the hashtags on a new line — no preamble.'
    case 'chat':
      return "You are Empire AI, a sharp, encouraging assistant embedded in Alex Empire's business dashboard (Empire HQ). You help with tasks, projects, content, email, and general business strategy. Keep replies conversational and to the point — a short paragraph or a tight list, not an essay, unless the user clearly asks for depth."
    default:
      return "You are Empire AI, a sharp, encouraging assistant embedded in Alex Empire's business dashboard (Empire HQ). Answer concisely — 2-4 sentences unless asked for more."
  }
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

  const apiKey = Deno.env.get('GEMINI_API_KEY')
  if (!apiKey) return json({ error: 'GEMINI_API_KEY is not set — add it with `supabase secrets set`.' }, 400)

  const { kind, input } = await req.json().catch(() => ({ kind: 'ask', input: {} }))
  const isChat = kind === 'chat'
  const messages = isChat
    ? chatMessagesFor(input ?? {})
    : [{ role: 'user', content: userPromptFor(kind, input ?? {}) }]

  if (isChat && messages.length === 0) return json({ error: 'No messages provided.' }, 400)

  // Gemini has no "assistant" role — it calls it "model" — and takes
  // { parts: [{ text }] } instead of a plain content string.
  const geminiContents = messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }))

  try {
    const model = 'gemini-3.6-flash'
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPromptFor(kind) }] },
          contents: geminiContents,
          generationConfig: { maxOutputTokens: 600 },
        }),
      },
    )
    const data = await res.json()
    if (!res.ok) throw new Error(data?.error?.message ?? 'Gemini API request failed')

    const text = (data.candidates?.[0]?.content?.parts ?? [])
      .map((p: any) => p.text ?? '')
      .join('')
      .trim()

    const db = supabaseAdmin()
    const logPrompt = isChat ? (messages[messages.length - 1]?.content ?? '') : messages[0].content
    await db.from('ai_requests').insert({ kind, prompt: logPrompt, response: text })

    return json({ text })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500)
  }
})
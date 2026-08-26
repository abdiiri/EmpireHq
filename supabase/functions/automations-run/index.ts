// @ts-nocheck — Deno edge function
// POST { event: string, payload?: object }
// Finds every active automation whose trigger_event matches, executes its
// action, and logs the outcome. Called by run-scheduler after a successful
// publish, or directly from the app (e.g. a "Run now" test button, or when
// an email gets marked important) — the pipeline is the same either way.
//
// 'create_task' and 'create_reminder' can't reach into the browser's local
// task list from a server function, so they drop a row into
// automation_outbox instead; the frontend subscribes via Realtime and
// materializes it into local state, then marks it consumed.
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

const fillTemplate = (template: string, payload: Record<string, unknown>) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key) => String(payload?.[key] ?? ''))

Deno.serve(async (req: Request) => {
  const preflight = handleOptions(req)
  if (preflight) return preflight
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  const { event, payload } = await req.json().catch(() => ({}))
  if (!event) return json({ error: 'event is required' }, 400)

  const db = supabaseAdmin()
  const { data: automations, error } = await db
    .from('automations').select('*').eq('trigger_event', event).eq('status', 'active')
  if (error) return json({ error: error.message }, 500)
  if (!automations || automations.length === 0) return json({ ran: 0, note: `No active automation for event "${event}"` })

  const outcomes = []
  for (const automation of automations) {
    try {
      const cfg = automation.action_config ?? {}
      if (automation.action_type === 'create_task') {
        await db.from('automation_outbox').insert({
          automation_id: automation.id,
          kind: 'task',
          payload: {
            title: fillTemplate(cfg.title_template ?? '{{title}}', payload ?? {}),
            category: cfg.category ?? 'Work',
            priority: cfg.priority ?? 'medium',
            due: 'Today',
            project: payload?.project ?? 'Empire HQ',
          },
        })
      } else if (automation.action_type === 'create_reminder') {
        await db.from('automation_outbox').insert({
          automation_id: automation.id,
          kind: 'notification',
          payload: { title: 'Reminder', detail: fillTemplate(cfg.detail_template ?? 'Upcoming: {{title}}', payload ?? {}) },
        })
      } else if (automation.action_type === 'send_notification') {
        await db.from('automation_outbox').insert({
          automation_id: automation.id,
          kind: 'notification',
          payload: { title: automation.name, detail: fillTemplate(cfg.detail_template ?? JSON.stringify(payload ?? {}), payload ?? {}) },
        })
      } else if (automation.action_type === 'schedule_social_posts') {
        const platforms = cfg.platforms ?? ['instagram']
        await db.from('scheduled_posts').insert({
          title: String(payload?.title ?? 'Untitled post'),
          caption: cfg.caption_template ? fillTemplate(cfg.caption_template, payload ?? {}) : String(payload?.title ?? ''),
          platforms,
          scheduled_at: new Date().toISOString(),
          status: 'scheduled',
        })
      }

      await db.from('automation_runs').insert({ automation_id: automation.id, event_payload: payload ?? {}, result: 'success' })
      await db.from('activity_log').insert({ type: 'automation', text: `"${automation.name}" ran`, detail: automation.action_label })
      outcomes.push({ automation: automation.name, result: 'success' })
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e)
      await db.from('automation_runs').insert({ automation_id: automation.id, event_payload: payload ?? {}, result: 'error', detail })
      outcomes.push({ automation: automation.name, result: 'error', detail })
    }
  }

  return json({ ran: outcomes.length, outcomes })
})

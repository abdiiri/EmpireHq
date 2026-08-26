import React, { useState, useRef, useEffect } from 'react'
import { useAppState } from '../state/AppState'
import { isBackendConfigured, chatWithEmpireAI, ChatMessage } from '../lib/backend'
import { SparklesIcon, SendIcon, XIcon, CrownIcon } from './Icons'

interface DisplayMessage {
  id: number
  role: 'user' | 'assistant'
  content: string
}

let msgIdCounter = 0

const suggestedPrompts = [
  "What should I focus on today?",
  "Summarize what's overdue across my projects",
  'Draft a quick update for my team',
  'Give me a content idea for this week',
]

// Used only when Supabase + GEMINI_API_KEY aren't configured, so the chat
// still feels alive in a local/demo setup instead of just erroring out.
const canned = (question: string, ctx: { tasksLeft: number; unreadEmails: number; onHold: number }): string => {
  const q = question.toLowerCase()
  if (q.includes('focus') || q.includes('today') || q.includes('priorit')) {
    return ctx.tasksLeft
      ? `You've got ${ctx.tasksLeft} open task(s) — start with whatever's highest priority and due soonest. Clear the small stuff first so the bigger items get your full attention.`
      : "You're clear on tasks right now — good time to get ahead on content or check in on projects that are on hold."
  }
  if (q.includes('email') || q.includes('inbox')) {
    return ctx.unreadEmails
      ? `You have ${ctx.unreadEmails} unread email(s) waiting. Worth a quick pass to flag anything time-sensitive before it piles up.`
      : "Inbox is caught up — nothing waiting on a reply right now."
  }
  if (q.includes('project')) {
    return ctx.onHold
      ? `${ctx.onHold} project(s) are on hold. Might be worth deciding this week whether to revive or archive them.`
      : 'Projects are all active — keep the momentum going on whichever has the nearest deadline.'
  }
  if (q.includes('content') || q.includes('caption') || q.includes('post') || q.includes('idea')) {
    return "A quick behind-the-scenes post tends to perform well — show a bit of the process behind something you shipped recently, and keep the caption short with a clear hook in the first line."
  }
  return "I'm running in local/demo mode right now, so my answers are pretty basic — connect Supabase + GEMINI_API_KEY (see .env.example) and I'll actually reason over your real data and give you proper answers."
}

// Builds a compact plain-text snapshot of the user's real data so Empire AI
// can answer questions like "how many projects do I have" instead of
// guessing. Kept short (names/status/counts, not full descriptions) to stay
// cheap on tokens — trimmed further with slice() caps per section.
const buildContext = (state: {
  tasks: ReturnType<typeof useAppState>['tasks']
  projects: ReturnType<typeof useAppState>['projects']
  emails: ReturnType<typeof useAppState>['emails']
  contentItems: ReturnType<typeof useAppState>['contentItems']
  automations: ReturnType<typeof useAppState>['automations']
  calendarEvents: ReturnType<typeof useAppState>['calendarEvents']
}): string => {
  const { tasks, projects, emails, contentItems, automations, calendarEvents } = state
  const lines: string[] = []

  lines.push(`PROJECTS (${projects.length} total):`)
  if (projects.length === 0) lines.push('  (none yet)')
  projects.slice(0, 40).forEach(p => {
    const done = (p.checklist || []).filter(c => c.done).length
    const total = (p.checklist || []).length
    lines.push(`  - "${p.name}" [${p.status}] ${p.progress}% done (${done}/${total} tasks checked off), deadline: ${p.deadline || 'none'}`)
  })

  lines.push(`\nTASKS (${tasks.length} total, ${tasks.filter(t => t.status !== 'completed').length} open):`)
  if (tasks.length === 0) lines.push('  (none yet)')
  tasks.slice(0, 60).forEach(t => {
    lines.push(`  - "${t.title}" [${t.status}] priority: ${t.priority}, due: ${t.due || 'none'}, project: ${t.project || 'none'}`)
  })

  lines.push(`\nEMAILS (${emails.length} total, ${emails.filter(e => e.unread).length} unread):`)
  emails.slice(0, 30).forEach(e => {
    lines.push(`  - from ${e.sender}: "${e.subject}" ${e.unread ? '(unread)' : ''}${e.starred ? ' (starred)' : ''}`)
  })

  lines.push(`\nCONTENT ITEMS (${contentItems.length} total):`)
  contentItems.slice(0, 30).forEach(c => {
    lines.push(`  - "${c.title}" on ${c.platform} [${c.status}]`)
  })

  lines.push(`\nAUTOMATIONS (${automations.length} total, ${automations.filter(a => a.status === 'active').length} active):`)
  automations.slice(0, 20).forEach(a => {
    lines.push(`  - "${a.name}" [${a.status}]: ${a.trigger} -> ${a.action}`)
  })

  lines.push(`\nUPCOMING CALENDAR EVENTS (${calendarEvents.length} total):`)
  calendarEvents.slice(0, 20).forEach(ev => {
    lines.push(`  - "${ev.title}" (${ev.type}) on day ${ev.day} at ${ev.time}`)
  })

  return lines.join('\n')
}

export const EmpireAIChat: React.FC = () => {
  const { modal, closeModal, tasks, emails, projects, contentItems, automations, calendarEvents, showToast } = useAppState()
  const [messages, setMessages] = useState<DisplayMessage[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const open = modal === 'ai'

  useEffect(() => {
    if (open) {
      setTimeout(() => textareaRef.current?.focus(), 50)
    }
  }, [open])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, sending])

  if (!open) return null

  const send = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || sending) return

    const userMsg: DisplayMessage = { id: ++msgIdCounter, role: 'user', content: trimmed }
    const nextMessages = [...messages, userMsg]
    setMessages(nextMessages)
    setInput('')
    setSending(true)

    try {
      if (isBackendConfigured) {
        const history: ChatMessage[] = nextMessages.map(m => ({ role: m.role, content: m.content }))
        const context = buildContext({ tasks, projects, emails, contentItems, automations, calendarEvents })
        const { text: reply } = await chatWithEmpireAI(history, context)
        setMessages(prev => [...prev, { id: ++msgIdCounter, role: 'assistant', content: reply }])
      } else {
        const tasksLeft = tasks.filter(t => t.status !== 'completed').length
        const unreadEmails = emails.filter(e => e.unread).length
        const onHold = projects.filter(p => p.status === 'on-hold').length
        await new Promise(r => setTimeout(r, 400))
        setMessages(prev => [...prev, { id: ++msgIdCounter, role: 'assistant', content: canned(trimmed, { tasksLeft, unreadEmails, onHold }) }])
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : 'unknown error'
      setMessages(prev => [...prev, { id: ++msgIdCounter, role: 'assistant', content: `I hit an error reaching the backend: ${message}` }])
      showToast('Empire AI is unavailable right now')
    } finally {
      setSending(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    send(input)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send(input)
    }
  }

  const handleClose = () => {
    closeModal()
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 md:p-8">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={handleClose} />

      <div className="relative z-10 w-full max-w-3xl h-full max-h-[820px] bg-empire-bg-card border border-empire-border rounded-2xl shadow-2xl animate-fade-in-scale flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-empire-border flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-empire-green/10 border border-empire-border-green flex items-center justify-center relative">
              <SparklesIcon size={18} className="text-empire-green" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                Empire AI
                <span className="w-1.5 h-1.5 rounded-full bg-empire-green animate-pulse-glow" />
              </h2>
              <p className="text-[11px] text-empire-text-muted">Your business co-pilot</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-empire-text-dim hover:text-white hover:bg-empire-bg-tertiary transition-all cursor-pointer"
          >
            <XIcon size={16} />
          </button>
        </div>

        {!isBackendConfigured && (
          <div className="px-5 py-2 bg-empire-amber/10 border-b border-empire-amber/20 text-[11px] text-empire-amber flex-shrink-0">
            Running in local/demo mode — connect Supabase + GEMINI_API_KEY for real AI chat. See .env.example.
          </div>
        )}

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <div className="w-16 h-16 rounded-2xl bg-empire-green/10 border border-empire-border-green flex items-center justify-center mb-4">
                <CrownIcon size={32} className="text-empire-green drop-shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
              </div>
              <h3 className="text-base font-bold text-white mb-1.5">Ask Empire AI anything</h3>
              <p className="text-[13px] text-empire-text-muted max-w-sm mb-5">
                Your tasks, projects, content, and inbox — Empire AI can help you think through any of it.
              </p>
              <div className="flex flex-col gap-2 w-full max-w-xs">
                {suggestedPrompts.map(p => (
                  <button
                    key={p}
                    onClick={() => send(p)}
                    className="text-left text-[12.5px] text-empire-text-secondary bg-empire-bg-tertiary border border-empire-border rounded-xl px-3.5 py-2.5 hover:border-empire-border-green hover:text-white transition-all cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map(m => (
            <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  m.role === 'user'
                    ? 'bg-gradient-to-br from-empire-green to-empire-green-dim text-empire-bg font-bold text-[11px]'
                    : 'bg-empire-green/10 border border-empire-border-green text-empire-green'
                }`}
              >
                {m.role === 'user' ? 'AE' : <SparklesIcon size={14} />}
              </div>
              <div
                className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-empire-green/10 border border-empire-border-green text-white'
                    : 'bg-empire-bg-tertiary border border-empire-border text-empire-text-secondary'
                }`}
              >
                {m.content}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-empire-green/10 border border-empire-border-green text-empire-green">
                <SparklesIcon size={14} />
              </div>
              <div className="bg-empire-bg-tertiary border border-empire-border rounded-2xl px-4 py-3 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-empire-text-dim animate-bounce [animation-delay:0ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-empire-text-dim animate-bounce [animation-delay:150ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-empire-text-dim animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          )}
        </div>

        {/* Composer */}
        <form onSubmit={handleSubmit} className="flex items-end gap-2.5 px-5 py-4 border-t border-empire-border flex-shrink-0">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message Empire AI..."
            rows={1}
            className="flex-1 max-h-32 bg-empire-bg-tertiary border border-empire-border rounded-xl px-4 py-2.5 text-[13px] text-white placeholder:text-empire-text-dim outline-none focus:border-empire-border-green resize-none transition-all"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="btn-primary w-10 h-10 !p-0 flex items-center justify-center flex-shrink-0 disabled:opacity-40"
          >
            <SendIcon size={15} />
          </button>
        </form>
      </div>
    </div>
  )
}
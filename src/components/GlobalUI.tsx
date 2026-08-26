import React, { useState, useEffect } from 'react'
import { useAppState, ModalType } from '../state/AppState'
import { CheckIcon, XIcon, SparklesIcon, PlusIcon } from './Icons'
import { isBackendConfigured, draftEmailReply, suggestCaption, schedulePost, listComments, addComment, subscribeToComments } from '../lib/backend'

export const ToastHost: React.FC = () => {
  const { toasts } = useAppState()
  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div
          key={t.id}
          className="animate-toast-in pointer-events-auto bg-empire-bg-card border border-empire-border-green rounded-xl px-4 py-3 shadow-2xl backdrop-blur-xl flex items-center gap-2.5 text-[13px] text-white min-w-[240px] max-w-[340px]"
        >
          <span className="w-5 h-5 rounded-full bg-empire-green/15 text-empire-green flex items-center justify-center flex-shrink-0">
            <CheckIcon size={11} />
          </span>
          {t.message}
        </div>
      ))}
    </div>
  )
}

const inputCls = "w-full h-9 bg-empire-bg-tertiary border border-empire-border rounded-lg px-3 text-sm text-white outline-none focus:border-empire-border-green transition-all"

const Field: React.FC<{ label: React.ReactNode; children: React.ReactNode }> = ({ label, children }) => (
  <label className="block">
    <div className="text-xs text-empire-text-muted mb-1">{label}</div>
    {children}
  </label>
)

const defaultsFor = (type: ModalType): Record<string, any> => {
  switch (type) {
    case 'task': return { title: '', category: 'Work', priority: 'medium', due: 'Today', project: '', parentId: null, dependsOn: [], recurrence: 'none' }
    case 'project': return { name: '', description: '', deadline: '', icon: '🚀', checklist: [] }
    case 'event': return { title: '', day: 21, time: '', duration: '30 min', type: 'meeting', recurrence: 'none' }
    case 'content': return { title: '', category: 'Work', platform: 'youtube', status: 'draft', caption: '', scheduledAt: '' }
    case 'automation': return { name: '', trigger: '', action: '' }
    case 'email': return { to: '', subject: '', message: '', inReplyTo: null }
    default: return {}
  }
}

const titles: Record<string, string> = {
  task: 'Add Task',
  project: 'New Project',
  event: 'Add Event',
  content: 'New Content',
  automation: 'New Automation',
  email: 'Compose Email',
}

const recurrenceOptions = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]

export const AddItemModal: React.FC = () => {
  const { modal, modalPrefill, closeModal, tasks, addTask, addProject, addEvent, addContentItem, addAutomation, sendEmail, showToast } = useAppState()
  const [form, setForm] = useState<any>(null)
  const [aiBusy, setAiBusy] = useState<string | null>(null)
  const [newChecklistItem, setNewChecklistItem] = useState('')

  useEffect(() => {
    if (modal && modal !== 'ai') {
      setForm({ ...defaultsFor(modal), ...(modalPrefill || {}) })
    } else {
      setForm(null)
    }
    setNewChecklistItem('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal])

  if (!modal || modal === 'ai' || !form) return null

  const set = (key: string, value: any) => setForm((f: any) => ({ ...f, [key]: value }))

  const handleDraftReply = async () => {
    if (!isBackendConfigured) {
      showToast('Connect Supabase + OPENAI_API_KEY to draft replies with AI — see .env.example')
      return
    }
    setAiBusy('email')
    try {
      const { text } = await draftEmailReply(form.originalSender || form.to || 'the sender', form.originalBody || form.subject || '', '')
      set('message', text)
    } catch (e) {
      showToast(`AI draft failed: ${e instanceof Error ? e.message : 'unknown error'}`)
    } finally {
      setAiBusy(null)
    }
  }

  const handleSuggestCaption = async () => {
    if (!isBackendConfigured) {
      showToast('Connect Supabase + OPENAI_API_KEY to suggest captions with AI — see .env.example')
      return
    }
    setAiBusy('content')
    try {
      const { text } = await suggestCaption(form.title || 'new post', form.platform || 'instagram', '')
      set('title', text.split('\n')[0]?.slice(0, 80) || form.title)
      set('caption', text)
    } catch (e) {
      showToast(`AI suggestion failed: ${e instanceof Error ? e.message : 'unknown error'}`)
    } finally {
      setAiBusy(null)
    }
  }

  const addChecklistDraftItem = () => {
    const title = newChecklistItem.trim()
    if (!title) return
    setForm((f: any) => ({ ...f, checklist: [...(f.checklist || []), title] }))
    setNewChecklistItem('')
  }

  const removeChecklistDraftItem = (idx: number) => {
    setForm((f: any) => ({ ...f, checklist: (f.checklist || []).filter((_: string, i: number) => i !== idx) }))
  }

  const toggleDependsOn = (id: number) => {
    setForm((f: any) => {
      const current: number[] = f.dependsOn || []
      const next = current.includes(id) ? current.filter(d => d !== id) : [...current, id]
      return { ...f, dependsOn: next }
    })
  }

  // Candidate tasks for "subtask of" / "depends on" — top-level tasks only,
  // and excluding the task itself when editing (not applicable on create).
  const parentCandidates = tasks.filter(t => !t.parentId)
  const dependencyCandidates = tasks.filter(t => t.id !== form.parentId && t.status !== 'completed')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (modal === 'task') addTask(form)
    if (modal === 'project') addProject(form)
    if (modal === 'event') addEvent(form)
    if (modal === 'content') {
      addContentItem(form)
      if (form.scheduledAt && isBackendConfigured) {
        schedulePost({ title: form.title, caption: form.caption, platforms: [form.platform], scheduledAt: new Date(form.scheduledAt).toISOString() })
          .catch((err) => showToast(`Couldn't write to the real scheduling pipeline: ${err instanceof Error ? err.message : 'unknown error'}`))
      }
    }
    if (modal === 'automation') addAutomation(form)
    if (modal === 'email') sendEmail(form)
    closeModal()
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeModal} />
      <form onSubmit={handleSubmit} className="relative z-10 w-full max-w-md card animate-fade-in-scale space-y-3">
        <div className="flex items-center justify-between mb-1">
          <div>
            <h3 className="text-sm font-bold text-white">{titles[modal]}</h3>
            {modal === 'email' && form.inReplyTo != null && (
              <p className="text-[11px] text-empire-green mt-0.5">Replying in thread — your reply will appear below the message</p>
            )}
          </div>
          <button type="button" onClick={closeModal} className="text-empire-text-dim hover:text-white cursor-pointer">
            <XIcon size={16} />
          </button>
        </div>

        {modal === 'task' && (
          <>
            <Field label="Title">
              <input required autoFocus value={form.title} onChange={e => set('title', e.target.value)} className={inputCls} placeholder="e.g. Reply to client" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category">
                <select value={form.category} onChange={e => set('category', e.target.value)} className={inputCls}>
                  {['Email', 'Content', 'Work', 'Design', 'Analytics'].map(c => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Priority">
                <select value={form.priority} onChange={e => set('priority', e.target.value)} className={inputCls}>
                  {['high', 'medium', 'low'].map(c => <option key={c}>{c}</option>)}
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Due"><input value={form.due} onChange={e => set('due', e.target.value)} className={inputCls} placeholder="Today" /></Field>
              <Field label="Project"><input value={form.project} onChange={e => set('project', e.target.value)} className={inputCls} placeholder="Empire HQ" /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Repeat">
                <select value={form.recurrence} onChange={e => set('recurrence', e.target.value)} className={inputCls}>
                  {recurrenceOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </Field>
              <Field label="Subtask of">
                <select value={form.parentId ?? ''} onChange={e => set('parentId', e.target.value ? Number(e.target.value) : null)} className={inputCls}>
                  <option value="">None (top-level task)</option>
                  {parentCandidates.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </Field>
            </div>
            {dependencyCandidates.length > 0 && (
              <Field label="Depends on (must complete first)">
                <div className="max-h-28 overflow-y-auto rounded-lg border border-empire-border bg-empire-bg-tertiary p-2 space-y-1.5">
                  {dependencyCandidates.map(t => (
                    <label key={t.id} className="flex items-center gap-2 text-xs text-empire-text-secondary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={(form.dependsOn || []).includes(t.id)}
                        onChange={() => toggleDependsOn(t.id)}
                        className="accent-empire-green"
                      />
                      {t.title}
                    </label>
                  ))}
                </div>
              </Field>
            )}
          </>
        )}

        {modal === 'project' && (
          <>
            <Field label="Name"><input required autoFocus value={form.name} onChange={e => set('name', e.target.value)} className={inputCls} /></Field>
            <Field label="Description"><input value={form.description} onChange={e => set('description', e.target.value)} className={inputCls} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Deadline"><input value={form.deadline} onChange={e => set('deadline', e.target.value)} className={inputCls} placeholder="Jun 30, 2025" /></Field>
              <Field label="Icon"><input value={form.icon} onChange={e => set('icon', e.target.value)} className={inputCls} /></Field>
            </div>
            <Field label="Tasks (check them off later to track progress)">
              <div className="flex gap-2">
                <input
                  value={newChecklistItem}
                  onChange={e => setNewChecklistItem(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addChecklistDraftItem() } }}
                  className={inputCls}
                  placeholder="e.g. Design the logo"
                />
                <button type="button" onClick={addChecklistDraftItem} className="btn-primary px-3 text-xs flex-shrink-0">
                  <PlusIcon size={14} />
                </button>
              </div>
              {(form.checklist || []).length > 0 && (
                <div className="mt-2 max-h-32 overflow-y-auto space-y-1.5 rounded-lg border border-empire-border bg-empire-bg-tertiary p-2">
                  {form.checklist.map((title: string, idx: number) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-empire-text-secondary">
                      <input type="checkbox" disabled className="accent-empire-green opacity-60" />
                      <span className="flex-1 truncate">{title}</span>
                      <button type="button" onClick={() => removeChecklistDraftItem(idx)} className="text-empire-text-dim hover:text-white cursor-pointer">
                        <XIcon size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Field>
          </>
        )}

        {modal === 'event' && (
          <>
            <Field label="Title"><input required autoFocus value={form.title} onChange={e => set('title', e.target.value)} className={inputCls} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Day">
                <select value={form.day} onChange={e => set('day', e.target.value)} className={inputCls}>
                  {[19, 20, 21, 22, 23, 24, 25].map(d => <option key={d} value={d}>May {d}</option>)}
                </select>
              </Field>
              <Field label="Type">
                <select value={form.type} onChange={e => set('type', e.target.value)} className={inputCls}>
                  {['meeting', 'content', 'call', 'review'].map(c => <option key={c}>{c}</option>)}
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Time"><input required value={form.time} onChange={e => set('time', e.target.value)} className={inputCls} placeholder="4:00 PM" /></Field>
              <Field label="Duration"><input value={form.duration} onChange={e => set('duration', e.target.value)} className={inputCls} placeholder="30 min" /></Field>
            </div>
            <Field label="Repeat">
              <select value={form.recurrence} onChange={e => set('recurrence', e.target.value)} className={inputCls}>
                {recurrenceOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </Field>
          </>
        )}

        {modal === 'content' && (
          <>
            <Field label="Title"><input required autoFocus value={form.title} onChange={e => set('title', e.target.value)} className={inputCls} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Platform">
                <select value={form.platform} onChange={e => set('platform', e.target.value)} className={inputCls}>
                  {['youtube', 'instagram', 'tiktok', 'facebook'].map(c => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Status">
                <select value={form.status} onChange={e => set('status', e.target.value)} className={inputCls}>
                  {['draft', 'scheduled', 'published'].map(c => <option key={c}>{c}</option>)}
                </select>
              </Field>
            </div>
            <Field label={<span className="flex items-center justify-between w-full">Caption
              <button type="button" onClick={handleSuggestCaption} disabled={aiBusy === 'content'} className="text-[11px] text-empire-green hover:text-empire-green-bright flex items-center gap-1 disabled:opacity-50 cursor-pointer">
                <SparklesIcon size={11} /> {aiBusy === 'content' ? 'Writing…' : 'Suggest with AI'}
              </button>
            </span>}>
              <textarea value={form.caption} onChange={e => set('caption', e.target.value)} className={inputCls + ' h-16 resize-none py-2'} placeholder="Caption + hashtags" />
            </Field>
            <Field label="Schedule for (real pipeline, optional)">
              <input type="datetime-local" value={form.scheduledAt} onChange={e => set('scheduledAt', e.target.value)} className={inputCls} />
            </Field>
            {!isBackendConfigured && form.scheduledAt && (
              <p className="text-[11px] text-empire-amber -mt-1.5">Supabase isn't connected — this will only show up locally, not actually publish. See .env.example.</p>
            )}
          </>
        )}

        {modal === 'automation' && (
          <>
            <Field label="Name"><input required autoFocus value={form.name} onChange={e => set('name', e.target.value)} className={inputCls} /></Field>
            <Field label="Trigger"><input required value={form.trigger} onChange={e => set('trigger', e.target.value)} className={inputCls} placeholder="When X happens" /></Field>
            <Field label="Action"><input required value={form.action} onChange={e => set('action', e.target.value)} className={inputCls} placeholder="Do Y" /></Field>
          </>
        )}

        {modal === 'email' && (
          <>
            <Field label="To"><input required autoFocus value={form.to} onChange={e => set('to', e.target.value)} className={inputCls} placeholder="name@email.com" /></Field>
            <Field label="Subject"><input required value={form.subject} onChange={e => set('subject', e.target.value)} className={inputCls} /></Field>
            <Field label={<span className="flex items-center justify-between w-full">Message
              {form.inReplyTo != null && (
                <button type="button" onClick={handleDraftReply} disabled={aiBusy === 'email'} className="text-[11px] text-empire-green hover:text-empire-green-bright flex items-center gap-1 disabled:opacity-50 cursor-pointer">
                  <SparklesIcon size={11} /> {aiBusy === 'email' ? 'Drafting…' : 'Draft with AI'}
                </button>
              )}
            </span>}>
              <textarea required value={form.message} onChange={e => set('message', e.target.value)} className={inputCls + ' h-24 resize-none py-2'} />
            </Field>
          </>
        )}

        <div className="flex gap-2 pt-2">
          <button type="submit" className="btn-primary flex-1 justify-center">Save</button>
          <button type="button" onClick={closeModal} className="btn-ghost flex-1 justify-center">Cancel</button>
        </div>
      </form>
    </div>
  )
}

// Highlights @mentions inline without needing a real user directory — just
// visually calls out the token so people scanning the thread can spot them.
const renderWithMentions = (body: string) => {
  const parts = body.split(/(@\w+)/g)
  return parts.map((part, i) =>
    part.startsWith('@') ? <span key={i} className="text-empire-green font-medium">{part}</span> : <React.Fragment key={i}>{part}</React.Fragment>,
  )
}

export const CommentsPanel: React.FC = () => {
  const { commentsTarget, closeComments, showToast } = useAppState()
  const [comments, setComments] = useState<any[]>([])
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!commentsTarget) return
    if (!isBackendConfigured) {
      setComments([])
      return
    }
    setLoading(true)
    listComments(commentsTarget.type, commentsTarget.id)
      .then(setComments)
      .catch(() => showToast('Could not load comments'))
      .finally(() => setLoading(false))

    const unsubscribe = subscribeToComments(commentsTarget.type, commentsTarget.id, (row) => {
      setComments(prev => [...prev, row])
    })
    return unsubscribe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commentsTarget?.type, commentsTarget?.id])

  if (!commentsTarget) return null

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!body.trim()) return
    if (!isBackendConfigured) {
      showToast('Connect Supabase to enable real comments — see .env.example')
      return
    }
    setSending(true)
    try {
      const row = await addComment(commentsTarget.type, commentsTarget.id, body.trim())
      if (row) setComments(prev => [...prev, row])
      setBody('')
    } catch {
      showToast('Could not post comment')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[95] flex justify-end">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={closeComments} />
      <div className="relative z-10 w-full max-w-sm h-full bg-empire-bg-card border-l border-empire-border flex flex-col animate-fade-in">
        <div className="flex items-center justify-between px-4 py-4 border-b border-empire-border">
          <div>
            <h3 className="text-sm font-bold text-white">Comments</h3>
            <p className="text-xs text-empire-text-muted truncate max-w-[220px]">{commentsTarget.title}</p>
          </div>
          <button onClick={closeComments} className="text-empire-text-dim hover:text-white cursor-pointer"><XIcon size={16} /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {!isBackendConfigured && (
            <div className="text-xs text-empire-amber bg-empire-amber/10 border border-empire-amber/20 rounded-lg p-3">
              Connect Supabase to enable real, persisted comments with @mentions — see .env.example.
            </div>
          )}
          {isBackendConfigured && loading && <div className="text-xs text-empire-text-muted">Loading…</div>}
          {isBackendConfigured && !loading && comments.length === 0 && (
            <div className="text-xs text-empire-text-muted">No comments yet — be the first.</div>
          )}
          {comments.map(c => (
            <div key={c.id} className="bg-empire-bg-tertiary border border-empire-border rounded-xl p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-white">{c.author_name}</span>
                <span className="text-[10px] text-empire-text-dim">{new Date(c.created_at).toLocaleString()}</span>
              </div>
              <p className="text-[13px] text-empire-text-secondary leading-snug whitespace-pre-wrap">{renderWithMentions(c.body)}</p>
            </div>
          ))}
        </div>

        <form onSubmit={handleSend} className="p-3 border-t border-empire-border flex gap-2">
          <input
            value={body}
            onChange={e => setBody(e.target.value)}
            placeholder="Write a comment — @mention a teammate"
            className="flex-1 bg-empire-bg-tertiary border border-empire-border rounded-lg px-3 py-2 text-[13px] text-white placeholder:text-empire-text-dim focus:outline-none focus:border-empire-border-green"
          />
          <button type="submit" disabled={sending} className="btn-primary text-xs disabled:opacity-50">
            {sending ? '…' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  )
}
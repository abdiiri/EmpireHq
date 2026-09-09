import React, { useState, useEffect } from 'react'
import { useAppState, ModalType } from '../state/AppState'
import { CheckIcon, XIcon, SparklesIcon, PlusIcon, UploadIcon, TrashIcon } from './Icons'
import { isBackendConfigured, draftEmailReply, suggestCaption, schedulePost, listComments, addComment, subscribeToComments } from '../lib/backend'
import { supabase } from '../lib/supabaseClient'
import { WEEKDAY_LABELS, toISODate, todayDate } from '../lib/taskDates'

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
    case 'task': return { title: '', category: 'Work', priority: 'medium', due: 'Today', project: '', parentId: null, dependsOn: [], recurrence: 'none', recurrenceDays: [] }
    case 'project': return { name: '', description: '', deadline: '', icon: '🚀', checklist: [] }
    case 'event': return { title: '', day: todayDate().getDate(), startDate: toISODate(todayDate()), endDate: '', time: '', duration: '30 min', type: 'meeting', recurrence: 'none', recurrenceDays: [] }
    case 'content': return { title: '', category: 'Work', platform: 'youtube', status: 'draft', caption: '', scheduledAt: '', mediaUrl: '' }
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

// The rest of the app stores/display event times as "h:mm AM/PM" (e.g.
// "4:00 PM" — see the sidebar's `event.time.split(' ')`), but a native
// <input type="time"> works in 24-hour "HH:MM". These convert between the
// two so the picker can drive the same stored format without touching
// anything else that reads event.time.
const to12HourTime = (value: string): string => {
  if (!value) return ''
  const [hStr, mStr] = value.split(':')
  let h = Number(hStr)
  if (Number.isNaN(h)) return ''
  const period = h >= 12 ? 'PM' : 'AM'
  h = h % 12
  if (h === 0) h = 12
  return `${h}:${mStr ?? '00'} ${period}`
}

const to24HourTime = (value: string): string => {
  if (!value) return ''
  const match = value.trim().match(/^(\d{1,2}):(\d{2})\s*([AaPp][Mm])$/)
  if (!match) return ''
  const [, hStr, mStr, period] = match
  let h = Number(hStr) % 12
  if (period.toUpperCase() === 'PM') h += 12
  return `${String(h).padStart(2, '0')}:${mStr}`
}

export const AddItemModal: React.FC = () => {
  const { modal, modalPrefill, closeModal, tasks, addTask, updateTask, deleteTask, addProject, addEvent, updateEvent, deleteEvent, addContentItem, addAutomation, sendEmail, showToast } = useAppState()
  const [form, setForm] = useState<any>(null)
  const [aiBusy, setAiBusy] = useState<string | null>(null)
  const [newChecklistItem, setNewChecklistItem] = useState('')
  const [mediaUploading, setMediaUploading] = useState(false)
  const [mediaFileName, setMediaFileName] = useState('')
  const [mediaError, setMediaError] = useState('')

  useEffect(() => {
    if (modal && modal !== 'ai') {
      setForm({ ...defaultsFor(modal), ...(modalPrefill || {}) })
    } else {
      setForm(null)
    }
    setNewChecklistItem('')
    setMediaUploading(false)
    setMediaFileName('')
    setMediaError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal])

  if (!modal || modal === 'ai' || !form) return null

  const set = (key: string, value: any) => setForm((f: any) => ({ ...f, [key]: value }))

  const handleDraftReply = async () => {
    if (!isBackendConfigured) {
      showToast('Connect Supabase + ANTHROPIC_API_KEY to draft replies with AI — see .env.example')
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
      showToast('Connect Supabase + ANTHROPIC_API_KEY to suggest captions with AI — see .env.example')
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

  const handleMediaFileChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setMediaError('')
    if (!isBackendConfigured || !supabase) {
      setMediaError('Connect Supabase to upload media — see .env.example')
      return
    }
    setMediaUploading(true)
    try {
      const path = `${Date.now()}-${file.name}`
      const { error } = await supabase.storage.from('content-media').upload(path, file)
      if (error) throw error
      const { data } = supabase.storage.from('content-media').getPublicUrl(path)
      set('mediaUrl', data.publicUrl)
      setMediaFileName(file.name)
    } catch (err) {
      setMediaError(`Upload failed: ${err instanceof Error ? err.message : 'unknown error'}`)
    } finally {
      setMediaUploading(false)
    }
  }

  const clearMediaFile = () => {
    set('mediaUrl', '')
    setMediaFileName('')
    setMediaError('')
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

  const toggleRecurrenceDay = (day: number) => {
    setForm((f: any) => {
      const current: number[] = f.recurrenceDays || []
      const next = current.includes(day) ? current.filter(d => d !== day) : [...current, day]
      return { ...f, recurrenceDays: next }
    })
  }

  // Candidate tasks for "subtask of" / "depends on" — top-level tasks only,
  // and excluding the task itself when editing (not applicable on create).
  const parentCandidates = tasks.filter(t => !t.parentId)
  const dependencyCandidates = tasks.filter(t => t.id !== form.parentId && t.status !== 'completed')

  const isEditingTask = modal === 'task' && form.id != null
  const isEditingEvent = modal === 'event' && form.id != null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (modal === 'task') {
      if (isEditingTask) updateTask(form.id, form)
      else addTask(form)
    }
    if (modal === 'project') addProject(form)
    if (modal === 'event') {
      if (isEditingEvent) updateEvent(form.id, form)
      else addEvent(form)
    }
    if (modal === 'content') {
      addContentItem(form)
      if (form.scheduledAt && isBackendConfigured) {
        schedulePost({ title: form.title, caption: form.caption, mediaUrl: form.mediaUrl || undefined, platforms: [form.platform], scheduledAt: new Date(form.scheduledAt).toISOString() })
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
            <h3 className="text-sm font-bold text-white">{isEditingTask ? 'Edit Task' : isEditingEvent ? 'Edit Event' : titles[modal]}</h3>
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
            {(() => {
              const hasWeekdayRecurrence = form.recurrence === 'weekly' && (form.recurrenceDays || []).length > 0
              return (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Due">
                    <input
                      value={hasWeekdayRecurrence ? 'Set by repeat days below' : form.due}
                      onChange={e => set('due', e.target.value)}
                      className={inputCls + (hasWeekdayRecurrence ? ' opacity-50 cursor-not-allowed' : '')}
                      placeholder="Today"
                      disabled={hasWeekdayRecurrence}
                    />
                  </Field>
                  <Field label="Project"><input value={form.project} onChange={e => set('project', e.target.value)} className={inputCls} placeholder="Empire HQ" /></Field>
                </div>
              )
            })()}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Repeat">
                <select
                  value={form.recurrence}
                  onChange={e => {
                    const value = e.target.value
                    setForm((f: any) => ({ ...f, recurrence: value, recurrenceDays: value === 'weekly' ? (f.recurrenceDays || []) : [] }))
                  }}
                  className={inputCls}
                >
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
            {form.recurrence === 'weekly' && (
              <Field label="Repeat on">
                <div className="flex gap-1.5">
                  {WEEKDAY_LABELS.map((label, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleRecurrenceDay(idx)}
                      className={`w-8 h-8 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                        (form.recurrenceDays || []).includes(idx)
                          ? 'bg-empire-green text-empire-bg border-empire-green'
                          : 'bg-empire-bg-tertiary border-empire-border text-empire-text-muted hover:border-empire-border-green'
                      }`}
                    >
                      {label[0]}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-empire-text-dim mt-1.5">
                  {(form.recurrenceDays || []).length > 0
                    ? `Starts today (won't show on earlier days) and repeats every ${(form.recurrenceDays as number[])
                        .slice()
                        .sort((a, b) => a - b)
                        .map(d => WEEKDAY_LABELS[d])
                        .join(', ')}.`
                    : 'Pick at least one day — or leave none picked to just use the Due date above.'}
                </p>
              </Field>
            )}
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
            {(() => {
              const isRecurring = form.recurrence && form.recurrence !== 'none'
              return (
                <div className="grid grid-cols-2 gap-3">
                  <Field label={isRecurring ? 'Starts on' : 'Date'}>
                    <input
                      required
                      type="date"
                      value={form.startDate || ''}
                      onChange={e => {
                        const value = e.target.value
                        setForm((f: any) => ({
                          ...f,
                          startDate: value,
                          day: value ? Number(value.split('-')[2]) : f.day,
                        }))
                      }}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Type">
                    <select value={form.type} onChange={e => set('type', e.target.value)} className={inputCls}>
                      {['meeting', 'content', 'call', 'review'].map(c => <option key={c}>{c}</option>)}
                    </select>
                  </Field>
                </div>
              )
            })()}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Time">
                <input
                  required
                  type="time"
                  value={to24HourTime(form.time)}
                  onChange={e => set('time', to12HourTime(e.target.value))}
                  className={inputCls}
                />
              </Field>
              <Field label="Duration"><input value={form.duration} onChange={e => set('duration', e.target.value)} className={inputCls} placeholder="30 min" /></Field>
            </div>
            <Field label="Repeat">
              <select
                value={form.recurrence}
                onChange={e => {
                  const value = e.target.value
                  setForm((f: any) => ({ ...f, recurrence: value, recurrenceDays: value === 'weekly' ? (f.recurrenceDays || []) : [], endDate: value === 'none' ? '' : f.endDate }))
                }}
                className={inputCls}
              >
                {recurrenceOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </Field>
            {form.recurrence !== 'none' && (
              <Field label="Ends on (optional)">
                <input
                  type="date"
                  value={form.endDate || ''}
                  min={form.startDate || undefined}
                  onChange={e => set('endDate', e.target.value)}
                  className={inputCls}
                />
              </Field>
            )}
            {form.recurrence === 'weekly' && (
              <Field label="Repeat on">
                <div className="flex gap-1.5">
                  {WEEKDAY_LABELS.map((label, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleRecurrenceDay(idx)}
                      className={`w-8 h-8 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                        (form.recurrenceDays || []).includes(idx)
                          ? 'bg-empire-green text-empire-bg border-empire-green'
                          : 'bg-empire-bg-tertiary border-empire-border text-empire-text-muted hover:border-empire-border-green'
                      }`}
                    >
                      {label[0]}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-empire-text-dim mt-1.5">
                  {(form.recurrenceDays || []).length > 0
                    ? `Repeats every ${(form.recurrenceDays as number[])
                        .slice()
                        .sort((a, b) => a - b)
                        .map(d => WEEKDAY_LABELS[d])
                        .join(', ')}, starting ${form.startDate || 'the date above'}${form.endDate ? ` through ${form.endDate}` : ''}.`
                    : 'Pick at least one day to repeat on, or leave none picked to use a single date instead.'}
                </p>
              </Field>
            )}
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
            <Field label="Media (video/image, optional)">
              {form.mediaUrl ? (
                <div className="flex items-center justify-between h-9 bg-empire-bg-tertiary border border-empire-border rounded-lg px-3 text-sm text-white">
                  <span className="truncate">{mediaFileName || 'File uploaded'}</span>
                  <button type="button" onClick={clearMediaFile} className="text-empire-text-muted hover:text-white flex-shrink-0 ml-2 cursor-pointer">
                    <XIcon size={13} />
                  </button>
                </div>
              ) : (
                <label className={inputCls + ' flex items-center gap-2 cursor-pointer text-empire-text-muted hover:text-empire-text-secondary' + (mediaUploading ? ' opacity-60 pointer-events-none' : '')}>
                  <UploadIcon size={14} />
                  {mediaUploading ? 'Uploading…' : 'Choose video or image'}
                  <input type="file" accept="video/*,image/*" className="hidden" onChange={handleMediaFileChosen} disabled={mediaUploading} />
                </label>
              )}
              {mediaError && <p className="text-[11px] text-empire-amber mt-1">{mediaError}</p>}
            </Field>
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
            {form.scheduledAt && !form.mediaUrl && (form.platform === 'tiktok' || form.platform === 'youtube') && (
              <p className="text-[11px] text-empire-amber -mt-1.5">{form.platform === 'tiktok' ? 'TikTok' : 'YouTube'} requires a video — this post will fail to publish without media attached.</p>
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
          {(isEditingTask || isEditingEvent) && (
            <button
              type="button"
              onClick={() => {
                if (isEditingTask) deleteTask(form.id)
                if (isEditingEvent) deleteEvent(form.id)
                closeModal()
              }}
              title={isEditingTask ? 'Delete task' : 'Delete event'}
              className="w-9 flex-shrink-0 rounded-lg border border-empire-red/30 text-empire-red hover:bg-empire-red/10 transition-all flex items-center justify-center cursor-pointer"
            >
              <TrashIcon size={14} />
            </button>
          )}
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

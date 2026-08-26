import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import {
  tasks as initialTasks,
  projects as initialProjects,
  calendarEvents as initialCalendarEvents,
  emails as initialEmails,
  contentItems as initialContentItems,
  automations as initialAutomations,
  notifications as initialNotifications,
} from '../data/mockData'
import { loadPersisted, savePersisted, clearPersisted } from './persist'
import { isBackendConfigured, subscribeToAutomationOutbox, fetchUnconsumedOutbox, markOutboxConsumed, logActivity, runAutomation as runAutomationBackend } from '../lib/backend'

export type Task = typeof initialTasks[number]
export type Project = typeof initialProjects[number]
export type CalendarEventT = typeof initialCalendarEvents[number]
export type EmailT = typeof initialEmails[number]
export type ContentItemT = typeof initialContentItems[number]
export type AutomationT = typeof initialAutomations[number]
export type NotificationT = typeof initialNotifications[number]

interface PersistedData {
  tasks: Task[]
  projects: Project[]
  calendarEvents: CalendarEventT[]
  emails: EmailT[]
  contentItems: ContentItemT[]
  automations: AutomationT[]
  notifications: NotificationT[]
}

// Loaded once at module scope (before the provider first renders) so the
// module-level idCounter below can be restored to a safe value immediately —
// otherwise newly-created items after a reload could collide with ids that
// were already persisted.
const persisted = loadPersisted<PersistedData>()

export type ModalType = 'task' | 'project' | 'event' | 'content' | 'automation' | 'email' | 'ai' | null

interface Toast {
  id: number
  message: string
}

interface AppStateValue {
  tasks: Task[]
  projects: Project[]
  calendarEvents: CalendarEventT[]
  emails: EmailT[]
  contentItems: ContentItemT[]
  automations: AutomationT[]

  addTask: (data: { title: string; category: string; priority: string; due: string; project: string; parentId?: number | null; dependsOn?: number[]; recurrence?: string }) => void
  toggleTask: (id: number) => void
  reorderTasks: (draggedId: number, targetId: number) => void

  addProject: (data: { name: string; description: string; deadline: string; icon: string; checklist?: string[] }) => void
  cycleProjectStatus: (id: number) => void
  setProjectStatus: (id: number, status: string) => void
  moveProject: (draggedId: number, status: string, beforeId?: number | null) => void
  addProjectChecklistItem: (projectId: number, title: string) => void
  toggleProjectChecklistItem: (projectId: number, itemId: number) => void
  removeProjectChecklistItem: (projectId: number, itemId: number) => void

  addEvent: (data: { title: string; day: number | string; time: string; duration: string; type: string; recurrence?: string }) => void

  addContentItem: (data: { title: string; platform: string; status: string }) => void

  addAutomation: (data: { name: string; trigger: string; action: string }) => void
  toggleAutomation: (id: number) => void

  toggleEmailStar: (id: number) => void
  archiveEmail: (id: number) => void
  deleteEmail: (id: number) => void
  sendEmail: (data: { to: string; subject: string; message: string; inReplyTo?: number | null }) => void

  toasts: Toast[]
  showToast: (message: string) => void

  notifications: NotificationT[]
  markNotificationRead: (id: number) => void
  markAllNotificationsRead: () => void

  resetAllData: () => void

  backendConfigured: boolean

  commentsTarget: { type: 'task' | 'project'; id: number; title: string } | null
  openComments: (type: 'task' | 'project', id: number, title: string) => void
  closeComments: () => void

  modal: ModalType
  modalPrefill: any
  openModal: (type: ModalType, prefill?: any) => void
  closeModal: () => void
}

const AppStateContext = createContext<AppStateValue | null>(null)

// Restored from localStorage (if present) so new items keep getting fresh
// ids across reloads instead of colliding with previously-persisted ones.
let idCounter = Math.max(10000, persisted?.idCounter || 0)

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tasks, setTasks] = useState<Task[]>(persisted?.data.tasks ?? initialTasks)
  const [projects, setProjects] = useState<Project[]>(persisted?.data.projects ?? initialProjects)
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventT[]>(persisted?.data.calendarEvents ?? initialCalendarEvents)
  const [emails, setEmails] = useState<EmailT[]>(persisted?.data.emails ?? initialEmails)
  const [contentItems, setContentItems] = useState<ContentItemT[]>(persisted?.data.contentItems ?? initialContentItems)
  const [automations, setAutomations] = useState<AutomationT[]>(persisted?.data.automations ?? initialAutomations)
  const [notifications, setNotifications] = useState<NotificationT[]>(persisted?.data.notifications ?? initialNotifications)

  const [toasts, setToasts] = useState<Toast[]>([])
  const [modal, setModal] = useState<ModalType>(null)
  const [modalPrefill, setModalPrefill] = useState<any>(null)
  const [commentsTarget, setCommentsTarget] = useState<{ type: 'task' | 'project'; id: number; title: string } | null>(null)
  const openComments = useCallback((type: 'task' | 'project', id: number, title: string) => setCommentsTarget({ type, id, title }), [])
  const closeComments = useCallback(() => setCommentsTarget(null), [])

  const showToast = useCallback((message: string) => {
    const id = ++idCounter
    setToasts(prev => [...prev, { id, message }])
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id))
    }, 3400)
  }, [])

  const openModal = useCallback((type: ModalType, prefill: any = null) => {
    setModalPrefill(prefill)
    setModal(type)
  }, [])
  const closeModal = useCallback(() => setModal(null), [])

  const addTask: AppStateValue['addTask'] = (data) => {
    setTasks(prev => [
      {
        id: ++idCounter,
        title: data.title,
        category: data.category,
        priority: data.priority,
        due: data.due,
        project: data.project,
        status: 'pending',
        parentId: data.parentId ?? null,
        dependsOn: data.dependsOn ?? [],
        recurrence: (data.recurrence as Task['recurrence']) ?? 'none',
      },
      ...prev,
    ])
    showToast(data.parentId ? `Subtask added: "${data.title}"` : `Task added: "${data.title}"`)
    if (isBackendConfigured) logActivity('task', `New task: "${data.title}"`, data.project)
  }
  const toggleTask = (id: number) => {
    setTasks(prev => {
      const task = prev.find(t => t.id === id)
      if (!task) return prev

      // Completing (not un-completing): check blockers first.
      if (task.status !== 'completed') {
        const blockers = prev.filter(t => (task.dependsOn || []).includes(t.id) && t.status !== 'completed')
        if (blockers.length > 0) {
          showToast(`Blocked: finish "${blockers[0].title}" first`)
          return prev
        }
        const openSubtasks = prev.filter(t => t.parentId === task.id && t.status !== 'completed')
        if (openSubtasks.length > 0) {
          showToast(`Finish all subtasks of "${task.title}" first`)
          return prev
        }
      }

      const next = prev.map(t => t.id === id ? { ...t, status: t.status === 'completed' ? 'pending' : 'completed' } as Task : t)

      // Recurring tasks spawn their next occurrence once completed.
      if (task.status !== 'completed' && task.recurrence && task.recurrence !== 'none') {
        const newId = ++idCounter
        next.unshift({
          ...task,
          id: newId,
          status: 'pending',
          due: task.recurrence === 'daily' ? 'Tomorrow' : task.due,
        })
        showToast(`"${task.title}" completed — next occurrence scheduled (${task.recurrence})`)
      }

      if (isBackendConfigured && task.status !== 'completed') logActivity('task', `Completed "${task.title}"`)

      return next
    })
  }
  const reorderTasks: AppStateValue['reorderTasks'] = (draggedId, targetId) => {
    if (draggedId === targetId) return
    setTasks(prev => {
      const draggedIdx = prev.findIndex(t => t.id === draggedId)
      const targetIdx = prev.findIndex(t => t.id === targetId)
      if (draggedIdx === -1 || targetIdx === -1) return prev
      const next = [...prev]
      const [item] = next.splice(draggedIdx, 1)
      const insertAt = next.findIndex(t => t.id === targetId)
      next.splice(insertAt === -1 ? next.length : insertAt, 0, item)
      return next
    })
  }

  // Progress is always derived from how many checklist items are checked off —
  // there's no separate manual "progress" input for the user to fill in.
  const recomputeProgress = (checklist: { done: boolean }[]) =>
    checklist.length ? Math.round((checklist.filter(c => c.done).length / checklist.length) * 100) : 0

  const addProject: AppStateValue['addProject'] = (data) => {
    const checklist = (data.checklist || [])
      .map(title => title.trim())
      .filter(Boolean)
      .map(title => ({ id: ++idCounter, title, done: false }))
    setProjects(prev => [
      { id: ++idCounter, name: data.name, description: data.description, progress: recomputeProgress(checklist), deadline: data.deadline, status: 'active', icon: data.icon || '🚀', team: ['AE'], checklist },
      ...prev,
    ])
    showToast(`Project created: "${data.name}"`)
    if (isBackendConfigured) logActivity('project', `New project: "${data.name}"`, data.description)
  }
  const addProjectChecklistItem: AppStateValue['addProjectChecklistItem'] = (projectId, title) => {
    const trimmed = title.trim()
    if (!trimmed) return
    setProjects(prev => prev.map(p => {
      if (p.id !== projectId) return p
      const checklist = [...(p.checklist || []), { id: ++idCounter, title: trimmed, done: false }]
      return { ...p, checklist, progress: recomputeProgress(checklist) }
    }))
  }
  const toggleProjectChecklistItem: AppStateValue['toggleProjectChecklistItem'] = (projectId, itemId) => {
    setProjects(prev => prev.map(p => {
      if (p.id !== projectId) return p
      const checklist = (p.checklist || []).map(c => c.id === itemId ? { ...c, done: !c.done } : c)
      return { ...p, checklist, progress: recomputeProgress(checklist) }
    }))
  }
  const removeProjectChecklistItem: AppStateValue['removeProjectChecklistItem'] = (projectId, itemId) => {
    setProjects(prev => prev.map(p => {
      if (p.id !== projectId) return p
      const checklist = (p.checklist || []).filter(c => c.id !== itemId)
      return { ...p, checklist, progress: recomputeProgress(checklist) }
    }))
  }
  const cycleProjectStatus = (id: number) => {
    const order = ['active', 'on-hold', 'completed']
    setProjects(prev => prev.map(p => {
      if (p.id !== id) return p
      const next = order[(order.indexOf(p.status) + 1) % order.length]
      return { ...p, status: next }
    }))
    showToast('Project status updated')
  }
  const setProjectStatus = (id: number, status: string) => {
    setProjects(prev => prev.map(p => (p.id === id ? { ...p, status } : p)))
    showToast(`Project marked ${status.replace('-', ' ')}`)
  }
  const moveProject: AppStateValue['moveProject'] = (draggedId, status, beforeId = null) => {
    setProjects(prev => {
      const draggedIdx = prev.findIndex(p => p.id === draggedId)
      if (draggedIdx === -1) return prev
      const next = [...prev]
      const [item] = next.splice(draggedIdx, 1)
      const updated = { ...item, status }
      if (beforeId != null) {
        const beforeIdx = next.findIndex(p => p.id === beforeId)
        if (beforeIdx === -1) next.push(updated)
        else next.splice(beforeIdx, 0, updated)
      } else {
        next.push(updated)
      }
      return next
    })
  }

  const addEvent: AppStateValue['addEvent'] = (data) => {
    setCalendarEvents(prev => [
      {
        id: ++idCounter,
        title: data.title,
        time: data.time,
        duration: data.duration || '30 min',
        type: data.type,
        day: Number(data.day),
        recurrence: (data.recurrence as CalendarEventT['recurrence']) ?? 'none',
      },
      ...prev,
    ])
    showToast(`Event added: "${data.title}"`)
  }

  const addContentItem: AppStateValue['addContentItem'] = (data) => {
    setContentItems(prev => [
      { id: ++idCounter, title: data.title, platform: data.platform, views: '—', engagement: '—', status: data.status, date: 'Just now', duration: '—' },
      ...prev,
    ])
    showToast(`Content added: "${data.title}"`)
    if (isBackendConfigured) {
      logActivity('content', `${data.status === 'published' ? 'Published' : 'Added'} "${data.title}"`, data.platform)
      if (data.status === 'published') {
        runAutomationBackend('content.published', { title: data.title, platforms: [data.platform] }).catch(() => {})
      }
    }
  }

  const addAutomation: AppStateValue['addAutomation'] = (data) => {
    setAutomations(prev => [
      { id: ++idCounter, name: data.name, trigger: data.trigger, action: data.action, status: 'active' },
      ...prev,
    ])
    showToast(`Automation created: "${data.name}"`)
  }
  const toggleAutomation = (id: number) => {
    setAutomations(prev => prev.map(a => a.id === id ? { ...a, status: a.status === 'active' ? 'inactive' : 'active' } : a))
  }

  const toggleEmailStar = (id: number) => {
    setEmails(prev => prev.map(e => e.id === id ? { ...e, starred: !e.starred } : e))
  }
  const archiveEmail = (id: number) => {
    setEmails(prev => prev.filter(e => e.id !== id))
    showToast('Email archived')
  }
  const deleteEmail = (id: number) => {
    setEmails(prev => prev.filter(e => e.id !== id))
    showToast('Email deleted')
  }
  const sendEmail: AppStateValue['sendEmail'] = (data) => {
    if (data.inReplyTo != null) {
      setEmails(prev => prev.map(e => {
        if (e.id !== data.inReplyTo) return e
        return {
          ...e,
          unread: false,
          thread: [
            ...e.thread,
            { id: ++idCounter, from: 'me' as const, sender: 'You', body: data.message, time: 'Just now' },
          ],
        }
      }))
      showToast(`Reply sent to ${data.to || 'recipient'}`)
      return
    }
    showToast(`Email sent to ${data.to || 'recipient'}`)
  }

  const markNotificationRead = (id: number) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
  }
  const markAllNotificationsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
  }

  // Materialize automations that ran server-side (e.g. from run-scheduler
  // firing while nobody was in the app) into local state: a queued 'task'
  // outbox row becomes a real task, a 'notification' row becomes a toast +
  // an entry in the notification bell.
  useEffect(() => {
    if (!isBackendConfigured) return
    let cancelled = false

    const materialize = (row: any) => {
      if (row.kind === 'task') {
        addTask({ ...row.payload })
      } else if (row.kind === 'notification') {
        setNotifications(prev => [
          { id: ++idCounter, type: 'automation', title: row.payload?.title || 'Automation', detail: row.payload?.detail || '', time: 'Just now', read: false, link: '/automations' },
          ...prev,
        ])
        showToast(row.payload?.title || 'An automation just ran')
      }
      markOutboxConsumed(row.id)
    }

    fetchUnconsumedOutbox().then(rows => { if (!cancelled) rows.forEach(materialize) }).catch(() => {})
    const unsubscribe = subscribeToAutomationOutbox(materialize)
    return () => { cancelled = true; unsubscribe() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Persist every slice to localStorage whenever any of it changes. This
  // effect intentionally does NOT run on toasts/modal state — only the data
  // that should actually survive a refresh.
  const isFirstRun = useRef(true)
  useEffect(() => {
    // Skip the very first run when we just hydrated from storage (or from
    // defaults) — avoids an unnecessary write before anything changed.
    if (isFirstRun.current) {
      isFirstRun.current = false
      return
    }
    savePersisted<PersistedData>(
      { tasks, projects, calendarEvents, emails, contentItems, automations, notifications },
      idCounter,
    )
  }, [tasks, projects, calendarEvents, emails, contentItems, automations, notifications])

  const resetAllData = () => {
    clearPersisted()
    setTasks(initialTasks)
    setProjects(initialProjects)
    setCalendarEvents(initialCalendarEvents)
    setEmails(initialEmails)
    setContentItems(initialContentItems)
    setAutomations(initialAutomations)
    setNotifications(initialNotifications)
    idCounter = 10000
    showToast('All data reset to defaults.')
  }

  const value: AppStateValue = {
    tasks, projects, calendarEvents, emails, contentItems, automations,
    addTask, toggleTask, reorderTasks,
    addProject, cycleProjectStatus, setProjectStatus, moveProject,
    addProjectChecklistItem, toggleProjectChecklistItem, removeProjectChecklistItem,
    addEvent,
    addContentItem,
    addAutomation, toggleAutomation,
    toggleEmailStar, archiveEmail, deleteEmail, sendEmail,
    toasts, showToast,
    notifications, markNotificationRead, markAllNotificationsRead,
    resetAllData,
    backendConfigured: isBackendConfigured,
    commentsTarget, openComments, closeComments,
    modal, modalPrefill, openModal, closeModal,
  }

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export const useAppState = () => {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider')
  return ctx
}

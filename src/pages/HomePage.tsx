import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { CrownGlowIcon, TrendingUpIcon, CheckIcon, ClockIcon, MailIcon, VideoIcon, RocketIcon, CheckSquareIcon, CalendarIcon, BarChart3Icon, ZapIcon, PlusIcon, SparklesIcon } from '../components/Icons'
import { calendarWeekDays, calendarDays, user as mockUser } from '../data/mockData'
import { useAppState, Task } from '../state/AppState'
import { useAuth } from '../state/AuthContext'
import { getTaskDue } from '../lib/taskDates'
import { isBackendConfigured, listRecentActivity, subscribeToActivity } from '../lib/backend'
import { QuickActionMenuItems } from '../components/Layout'

const CrownVisualization: React.FC = () => {
  const navigate = useNavigate()
  const nodes = [
    { icon: MailIcon, label: 'Inbox', angle: -60, path: '/inbox' },
    { icon: VideoIcon, label: 'Content', angle: -20, path: '/content' },
    { icon: RocketIcon, label: 'Projects', angle: 20, path: '/projects' },
    { icon: CheckSquareIcon, label: 'Tasks', angle: 60, path: '/tasks' },
    { icon: CalendarIcon, label: 'Calendar', angle: 100, path: '/calendar' },
    { icon: BarChart3Icon, label: 'Analytics', angle: 140, path: '/analytics' },
    { icon: ZapIcon, label: 'Auto', angle: 180, path: '/automations' },
  ]

  return (
    <div className="relative w-full h-[340px] flex items-center justify-center">
      {/* Orbit rings */}
      <div className="absolute w-[260px] h-[260px] border border-empire-green/15 rounded-full animate-orbit" />
      <div className="absolute w-[320px] h-[320px] border border-empire-green/[0.08] rounded-full animate-orbit-reverse" />

      {/* Crown */}
      <CrownGlowIcon size={120} className="animate-crown-pulse z-10" />

      {/* Orbital nodes */}
      {nodes.map((node, i) => {
        const radius = 130
        const angleRad = (node.angle * Math.PI) / 180
        const x = Math.cos(angleRad) * radius
        const y = Math.sin(angleRad) * radius
        const Icon = node.icon
        return (
          <div
            key={i}
            onClick={() => navigate(node.path)}
            title={node.label}
            className="absolute w-11 h-11 rounded-full bg-empire-bg-card border border-empire-border-green flex items-center justify-center text-empire-green shadow-[0_0_12px_rgba(34,197,94,0.15)] cursor-pointer hover:scale-115 hover:shadow-[0_0_24px_rgba(34,197,94,0.3)] hover:bg-empire-green/10 transition-all z-5"
            style={{ transform: `translate(${x}px, ${y}px)` }}
          >
            <Icon size={18} />
          </div>
        )
      })}

      {/* Particles */}
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={`p-${i}`}
          className="absolute w-[3px] h-[3px] rounded-full bg-empire-green animate-particle"
          style={{
            left: `${20 + Math.random() * 60}%`,
            top: `${20 + Math.random() * 60}%`,
            animationDelay: `${i * 0.5}s`,
          }}
        />
      ))}
    </div>
  )
}

const MetricCard: React.FC<{ label: string; value: string; change: string; positive: boolean }> = ({ label, value, change, positive }) => (
  <div className="metric-card">
    <div className="text-xs text-empire-text-muted font-medium mb-2">{label}</div>
    <div className="text-[28px] font-extrabold text-white leading-none mb-1.5 font-mono">{value}</div>
    <div className={`text-xs font-semibold flex items-center gap-1 ${positive ? 'text-empire-green' : 'text-empire-red'}`}>
      {positive ? <TrendingUpIcon size={12} /> : <TrendingUpIcon size={12} className="rotate-180" />}
      {change}
    </div>
  </div>
)

const FocusItem: React.FC<{ task: Task; onToggle: () => void }> = ({ task, onToggle }) => {
  const completed = task.status === 'completed'
  const priorityColors: Record<string, string> = {
    high: 'bg-empire-red/15 text-empire-red',
    medium: 'bg-empire-amber/15 text-empire-amber',
    low: 'bg-empire-green/15 text-empire-green',
  }

  return (
    <div className={`flex items-center gap-3 py-3 border-b border-empire-border last:border-0 transition-all hover:pl-1 cursor-pointer ${completed ? 'opacity-60' : ''}`}>
      <div
        onClick={onToggle}
        className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 cursor-pointer transition-all ${
          completed ? 'bg-empire-green border-empire-green' : 'border-empire-border hover:border-empire-green'
        }`}
      >
        {completed && <CheckIcon size={12} className="text-empire-bg" />}
      </div>
      <div className="flex-1">
        <div className={`text-[13px] font-medium transition-all ${completed ? 'line-through text-empire-text-muted' : 'text-white'}`}>
          {task.title}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${priorityColors[task.priority] || priorityColors.low}`}>
            {task.priority}
          </span>
          <span className="text-[11px] text-empire-text-dim">{getTaskDue(task) === 'Today' ? 'Due today' : getTaskDue(task)}</span>
        </div>
      </div>
    </div>
  )
}

const ActivityItem: React.FC<{ activity: { id: number | string; type: string; text: string; detail: string; time: string } }> = ({ activity }) => {
  const iconStyles: Record<string, string> = {
    email: 'bg-blue-500/10 text-blue-400',
    content: 'bg-purple-500/10 text-purple-400',
    project: 'bg-empire-green/10 text-empire-green',
    revenue: 'bg-empire-amber/10 text-empire-amber',
    task: 'bg-cyan-500/10 text-cyan-400',
    automation: 'bg-empire-green/10 text-empire-green',
    comment: 'bg-blue-500/10 text-blue-400',
  }

  const icons: Record<string, React.ReactNode> = {
    email: <MailIcon size={14} />,
    content: <VideoIcon size={14} />,
    project: <RocketIcon size={14} />,
    revenue: <TrendingUpIcon size={14} />,
    task: <CheckSquareIcon size={14} />,
    automation: <ZapIcon size={14} />,
    comment: <MailIcon size={14} />,
  }

  return (
    <div className="flex gap-3 py-2.5 border-b border-empire-border last:border-0">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${iconStyles[activity.type] || 'bg-empire-bg-tertiary text-empire-text-muted'}`}>
        {icons[activity.type] || <ZapIcon size={14} />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[13px] text-empire-text-secondary leading-snug">
          <strong className="text-white font-semibold">{activity.text}</strong>
        </div>
        <div className="text-[11px] text-empire-text-dim mt-0.5">{activity.detail}</div>
        <div className="text-[11px] text-empire-text-dim">{activity.time}</div>
      </div>
    </div>
  )
}

const EmpireScoreRing: React.FC<{ score: number }> = ({ score }) => {
  const circumference = 2 * Math.PI * 35
  const offset = circumference - (score / 100) * circumference

  return (
    <div className="w-20 h-20 relative">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 80 80">
        <circle cx="40" cy="40" r="35" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
        <circle
          cx="40" cy="40" r="35" fill="none" stroke="#22c55e" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-[1.5s] ease-out drop-shadow-[0_0_4px_rgba(34,197,94,0.5)]"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-lg font-bold text-white font-mono">{score}</span>
      </div>
    </div>
  )
}

const relativeTime = (iso: string) => {
  const diffMs = Date.now() - new Date(iso).getTime()
  const mins = Math.round(diffMs / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

const HomePage: React.FC = () => {
  const navigate = useNavigate()
  const { tasks, projects, contentItems, calendarEvents, emails, automations, toggleTask, openModal } = useAppState()
  const { authUser } = useAuth()
  const displayName = authUser?.name || mockUser.name
  const [quickOpen, setQuickOpen] = useState(false)
  const [liveActivity, setLiveActivity] = useState<{ id: number | string; type: string; text: string; detail: string; time: string }[] | null>(null)

  useEffect(() => {
    if (!isBackendConfigured) return
    let cancelled = false
    listRecentActivity()
      .then(rows => {
        if (cancelled || rows.length === 0) return
        setLiveActivity(rows.map((r: any) => ({ id: r.id, type: r.type, text: r.text, detail: r.detail ?? '', time: relativeTime(r.created_at) })))
      })
      .catch(() => {})
    const unsubscribe = subscribeToActivity((row: any) => {
      setLiveActivity(prev => [
        { id: row.id, type: row.type, text: row.text, detail: row.detail ?? '', time: 'Just now' },
        ...(prev ?? []),
      ].slice(0, 8))
    })
    return () => { cancelled = true; unsubscribe() }
  }, [])

  // Spoken welcome greeting using the browser's free, built-in text-to-speech
  // (SpeechSynthesis) — no API key, no cost, no network call. Fires every
  // time this page mounts — i.e. every full page reload, and every time you
  // navigate back to the dashboard from another route.
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    // Cancel any greeting still queued/speaking from a previous mount (e.g.
    // fast route in/out) so utterances don't stack up and speak on top of
    // each other.
    window.speechSynthesis.cancel()
    const firstName = displayName.split(' ')[0]
    const utterance = new SpeechSynthesisUtterance(`Hi ${firstName}, welcome. What should we do today?`)
    utterance.rate = 1
    utterance.pitch = 1
    window.speechSynthesis.speak(utterance)
  }, [displayName])

  // ── Real, computed replacements for what used to be hardcoded demo numbers ──
  const completedTasks = tasks.filter(t => t.status === 'completed').length
  const activeProjects = projects.filter(p => p.status === 'active').length
  const publishedContent = contentItems.filter(c => c.status === 'published').length
  const unreadEmails = emails.filter(e => e.unread).length

  const metricCards = [
    { label: 'Active Projects', value: String(activeProjects), change: `${projects.length} total`, positive: true },
    { label: 'Tasks Completed', value: `${completedTasks}/${tasks.length}`, change: tasks.length ? `${Math.round((completedTasks / tasks.length) * 100)}%` : '0%', positive: true },
    { label: 'Content Published', value: String(publishedContent), change: `${contentItems.length} total`, positive: true },
    { label: 'Unread Emails', value: String(unreadEmails), change: `${emails.length} in inbox`, positive: unreadEmails === 0 },
  ]

  const taskCompletionRate = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0
  const avgProjectProgress = projects.length ? Math.round(projects.reduce((s, p) => s + p.progress, 0) / projects.length) : 0
  const contentPublishRate = contentItems.length ? Math.round((publishedContent / contentItems.length) * 100) : 0
  const activeAutomationRate = automations.length ? Math.round((automations.filter(a => a.status === 'active').length / automations.length) * 100) : 0
  const inboxHealth = emails.length ? Math.round(((emails.length - unreadEmails) / emails.length) * 100) : 100

  const empireScoreBreakdown = [
    { label: 'Tasks', value: taskCompletionRate },
    { label: 'Projects', value: avgProjectProgress },
    { label: 'Content', value: contentPublishRate },
    { label: 'Automations', value: activeAutomationRate },
    { label: 'Inbox', value: inboxHealth },
  ]
  const empireScoreValue = Math.round(
    empireScoreBreakdown.reduce((s, b) => s + b.value, 0) / empireScoreBreakdown.length,
  )

  const focusTasks = tasks
    .filter(t => t.status !== 'completed')
    .sort((a, b) => {
      const order: Record<string, number> = { high: 0, medium: 1, low: 2 }
      const dueScore = (t: Task) => (getTaskDue(t) === 'Today' ? 0 : 1)
      return dueScore(a) - dueScore(b) || (order[a.priority] ?? 3) - (order[b.priority] ?? 3)
    })
    .slice(0, 4)

  // Without a persisted activity log (local-only mode), the most honest stand-in
  // for "recent activity" is the most recently created items across each area —
  // ids increase monotonically as things are added, so sorting by id descends
  // roughly by recency.
  const fallbackActivity = useMemo(() => {
    const entries: { id: number | string; type: string; text: string; detail: string; time: string; sortKey: number }[] = []
    for (const t of tasks) {
      entries.push({ id: `task-${t.id}`, type: 'task', text: t.status === 'completed' ? `Completed "${t.title}"` : `Task added: "${t.title}"`, detail: t.project, time: '', sortKey: t.id })
    }
    for (const p of projects) {
      entries.push({ id: `project-${p.id}`, type: 'project', text: `"${p.name}" is ${p.progress}% complete`, detail: p.status, time: '', sortKey: p.id })
    }
    for (const c of contentItems) {
      entries.push({ id: `content-${c.id}`, type: 'content', text: c.status === 'published' ? `Published "${c.title}"` : `"${c.title}" is ${c.status}`, detail: c.platform, time: '', sortKey: c.id })
    }
    return entries.sort((a, b) => b.sortKey - a.sortKey).slice(0, 4)
  }, [tasks, projects, contentItems])

  const upcomingEventsReal = [...calendarEvents]
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time))
    .slice(0, 3)

  const eventsPerWeekday = calendarWeekDays.map((_, i) => {
    const day = calendarDays[i]
    return calendarEvents.filter(e => e.day === day || (e.recurrence === 'daily' && day >= e.day)).length
  })
  const maxWeekdayEvents = Math.max(1, ...eventsPerWeekday)

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Hero Section */}
      <div className="relative p-8 rounded-[20px] bg-gradient-to-br from-empire-bg-card/95 to-[rgba(10,15,18,0.98)] border border-empire-border overflow-hidden">
        <div className="absolute -top-1/2 -right-[20%] w-[600px] h-[600px] bg-[radial-gradient(circle,rgba(34,197,94,0.06)_0%,transparent_70%)] pointer-events-none" />

        <div className="grid grid-cols-2 gap-10 items-center relative z-10">
          <div>
            <div className="text-sm text-empire-green font-semibold mb-2 flex items-center gap-1.5">
              Good morning, {displayName.split(' ')[0]} <span className="text-base">👋</span>
            </div>
            <h2 className="text-4xl font-extrabold leading-[1.15] mb-2.5 bg-gradient-to-br from-white to-gray-400 bg-clip-text text-transparent">
              Time to build<br />your empire.
            </h2>
            <p className="text-[15px] text-empire-text-muted mb-6 max-w-[400px]">
              Everything you need, in one place.
            </p>
            <div className="flex gap-2.5 relative">
              <button onClick={() => setQuickOpen(o => !o)} className="btn-primary">
                <PlusIcon size={16} />
                Quick Action
              </button>
              <button
                onClick={() => openModal('ai')}
                className="btn-secondary"
              >
                <SparklesIcon size={16} />
                Ask Empire AI
              </button>

              {quickOpen && (
                <div className="absolute top-full left-0 mt-2 z-50 bg-empire-bg-card border border-empire-border rounded-2xl p-2 shadow-2xl animate-fade-in-scale backdrop-blur-xl min-w-[200px]">
                  <QuickActionMenuItems onDone={() => setQuickOpen(false)} />
                </div>
              )}
              {quickOpen && <div className="fixed inset-0 z-40" onClick={() => setQuickOpen(false)} />}
            </div>
          </div>
          <CrownVisualization />
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-4 gap-4">
        {metricCards.map((m, i) => (
          <MetricCard key={i} {...m} />
        ))}
      </div>

      {/* Middle Row */}
      <div className="grid grid-cols-3 gap-4">
        {/* Today's Focus */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Today's Focus</h3>
              <p className="text-xs text-empire-text-muted mt-0.5">Most important actions</p>
            </div>
            <span onClick={() => navigate('/tasks')} className="text-xs text-empire-green font-medium cursor-pointer hover:text-empire-green-bright transition-colors">View All</span>
          </div>
          <div>
            {focusTasks.length === 0 && (
              <div className="text-center py-6 text-xs text-empire-text-muted">Nothing outstanding — nice work.</div>
            )}
            {focusTasks.map(task => (
              <FocusItem key={task.id} task={task} onToggle={() => toggleTask(task.id)} />
            ))}
          </div>
        </div>

        {/* Empire Score */}
        <div className="empire-score-card">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold text-empire-green tracking-wider">EMPIRE SCORE</span>
          </div>
          <div className="flex items-center gap-4">
            <EmpireScoreRing score={empireScoreValue} />
            <div>
              <div className="text-[42px] font-black text-white font-mono leading-none">{empireScoreValue}</div>
              <div className="text-xs text-empire-green mt-1 font-medium">
                {empireScoreValue >= 75 ? 'Great Progress' : empireScoreValue >= 45 ? 'Making Progress' : 'Just Getting Started'}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-5 gap-2 mt-4">
            {empireScoreBreakdown.map((item, i) => (
              <div key={i} className="text-center p-2 rounded-md bg-white/[0.02]">
                <div className="text-[10px] text-empire-text-muted mb-1">{item.label}</div>
                <div className="text-sm font-bold text-white">{item.value}%</div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Recent Activity</h3>
              <p className="text-xs text-empire-text-muted mt-0.5">
                {liveActivity ? 'Live feed' : 'What happened recently'}
              </p>
            </div>
          </div>
          <div>
            {(liveActivity ?? fallbackActivity).length === 0 && (
              <div className="text-center py-6 text-xs text-empire-text-muted">No activity yet.</div>
            )}
            {(liveActivity ?? fallbackActivity).map(activity => (
              <ActivityItem key={activity.id} activity={activity} />
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-3 gap-4">
        {/* Upcoming Events */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Upcoming</h3>
              <p className="text-xs text-empire-text-muted mt-0.5">Next on your schedule</p>
            </div>
            <CalendarIcon size={16} className="text-empire-text-muted" />
          </div>
          <div className="space-y-3">
            {upcomingEventsReal.length === 0 && (
              <div className="text-center py-6 text-xs text-empire-text-muted">No events scheduled.</div>
            )}
            {upcomingEventsReal.map(event => (
              <div key={event.id} onClick={() => navigate('/calendar')} className="flex items-center gap-3 p-3 rounded-xl bg-empire-bg-tertiary border border-empire-border hover:border-empire-border-green transition-all cursor-pointer">
                <div className="w-10 h-10 rounded-lg bg-empire-green/10 flex items-center justify-center text-empire-green flex-shrink-0">
                  <ClockIcon size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-white truncate">{event.title}</div>
                  <div className="text-xs text-empire-text-muted">{event.time}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Weekly Overview */}
        <div onClick={() => navigate('/calendar')} className="card col-span-2 cursor-pointer hover:border-empire-border-green transition-all">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Weekly Overview</h3>
              <p className="text-xs text-empire-text-muted mt-0.5">Scheduled events this week</p>
            </div>
            <div className="flex gap-1">
              {calendarWeekDays.map((day, i) => (
                <div key={day} className="text-center">
                  <div className="text-[10px] text-empire-text-muted mb-1">{day}</div>
                  <div
                    className="w-8 rounded-t-md bg-gradient-to-t from-empire-green/20 to-empire-green/60 mx-0.5 transition-all hover:from-empire-green/30 hover:to-empire-green/80"
                    style={{ height: `${Math.max(6, (eventsPerWeekday[i] / maxWeekdayEvents) * 80)}px` }}
                    title={`${eventsPerWeekday[i]} event(s)`}
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between text-xs text-empire-text-muted mt-2">
            <span>Discipline today, empire tomorrow.</span>
            <TrendingUpIcon size={14} className="text-empire-green" />
          </div>
        </div>
      </div>
    </div>
  )
}

export default HomePage

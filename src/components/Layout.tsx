import React, { useState, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  CrownIcon, HomeIcon, MailIcon, VideoIcon, RocketIcon,
  CalendarIcon, BarChart3Icon, CheckSquareIcon, ZapIcon, SettingsIcon,
  SearchIcon, BellIcon, PlusIcon, SparklesIcon,
  TrendingUpIcon, RocketIcon as ProjectIcon, ZapIcon as AutomationIcon,
  LogOutIcon
} from './Icons'
import { useAppState } from '../state/AppState'
import { useAuth } from '../state/AuthContext'
import { getTaskDue } from '../lib/taskDates'
import { user as mockUser } from '../data/mockData'

const navItems = [
  { id: 'home', label: 'Home', icon: HomeIcon, path: '/' },
  { id: 'inbox', label: 'Inbox', icon: MailIcon, path: '/inbox' },
  { id: 'content', label: 'Content', icon: VideoIcon, path: '/content' },
  { id: 'projects', label: 'Projects', icon: RocketIcon, path: '/projects' },
  { id: 'calendar', label: 'Calendar', icon: CalendarIcon, path: '/calendar' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3Icon, path: '/analytics' },
  { id: 'tasks', label: 'Tasks', icon: CheckSquareIcon, path: '/tasks' },
  { id: 'automations', label: 'Automations', icon: ZapIcon, path: '/automations' },
  { id: 'settings', label: 'Settings', icon: SettingsIcon, path: '/settings' },
]

const pageTitles: Record<string, { title: string; subtitle: string }> = {
  '/': { title: 'Command Center', subtitle: 'Your empire at a glance' },
  '/inbox': { title: 'Inbox', subtitle: 'Turn messages into actions' },
  '/content': { title: 'Content Hub', subtitle: 'Your content command center' },
  '/projects': { title: 'Projects', subtitle: 'Manage your bigger goals' },
  '/calendar': { title: 'Calendar', subtitle: 'Your command schedule' },
  '/analytics': { title: 'Analytics', subtitle: 'Business intelligence' },
  '/tasks': { title: 'Tasks', subtitle: 'Execute with precision' },
  '/automations': { title: 'Automations', subtitle: 'Make Empire HQ work while you work' },
  '/settings': { title: 'Settings', subtitle: 'Configure your empire' },
}

export const Sidebar: React.FC = () => {
  const location = useLocation()
  const { emails } = useAppState()
  const { authUser, session, signOut } = useAuth()
  const unreadEmails = emails.filter(e => e.unread).length
  const displayName = authUser?.name || mockUser.name
  const displayAvatar = authUser?.initials || mockUser.avatar

  return (
    <aside className="w-[240px] h-screen bg-empire-bg-secondary border-r border-empire-border flex flex-col flex-shrink-0 z-50">
      {/* Logo */}
      <div className="px-5 py-5 flex items-center gap-2.5 border-b border-empire-border">
        <div className="w-8 h-8 flex items-center justify-center">
          <CrownIcon size={28} className="text-empire-green drop-shadow-[0_0_6px_rgba(34,197,94,0.6)]" />
        </div>
        <span className="text-[15px] font-extrabold tracking-[1.5px] text-white">EMPIRE HQ</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2.5 py-3 overflow-y-auto flex flex-col gap-0.5">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = location.pathname === item.path
          return (
            <Link
              key={item.id}
              to={item.path}
              className={`
                flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all duration-150 relative overflow-hidden cursor-pointer
                ${isActive
                  ? 'text-empire-green-bright bg-gradient-to-r from-empire-green/10 to-empire-green/[0.04] border border-empire-border-green shadow-[0_0_12px_rgba(34,197,94,0.08)]'
                  : 'text-empire-text-secondary border border-transparent hover:text-white hover:bg-empire-bg-tertiary hover:border-empire-border'
                }
              `}
            >
              <span className="absolute inset-0 bg-gradient-to-r from-empire-green/5 to-transparent opacity-0 hover:opacity-100 transition-opacity" />
              <Icon size={18} className="relative z-10 flex-shrink-0" />
              <span className="relative z-10">{item.label}</span>
              {item.id === 'inbox' && unreadEmails > 0 && (
                <span className="relative z-10 ml-auto bg-empire-green text-empire-bg text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                  {unreadEmails}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* User Card */}
      <div className="px-2.5 pb-3 flex flex-col gap-1.5">
        <Link to="/settings" className="mx-2 p-3 rounded-xl bg-empire-bg-tertiary border border-empire-border flex items-center gap-2.5 cursor-pointer transition-all duration-150 hover:border-empire-border-green hover:shadow-[0_0_8px_rgba(34,197,94,0.1)]">
          {authUser?.avatarUrl ? (
            <img src={authUser.avatarUrl} alt={displayName} className="w-9 h-9 rounded-full flex-shrink-0 object-cover" />
          ) : (
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-empire-green to-empire-green-dim flex items-center justify-center font-bold text-[13px] text-empire-bg flex-shrink-0">
              {displayAvatar}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold text-white truncate">{displayName}</div>
            <div className="text-[11px] text-empire-green font-medium">{mockUser.plan}</div>
          </div>
        </Link>
        {session && (
          <button
            onClick={() => signOut()}
            className="mx-2 flex items-center gap-2 px-3 py-2 rounded-xl text-[12px] font-medium text-empire-text-dim hover:text-empire-red hover:bg-empire-red/10 transition-all cursor-pointer"
          >
            <LogOutIcon size={14} />
            Sign out
          </button>
        )}
      </div>
    </aside>
  )
}

type SearchResult = { id: string; type: string; label: string; sublabel: string; path: string }

const notificationIcons: Record<string, React.FC<{ size?: number; className?: string }>> = {
  email: MailIcon,
  task: CheckSquareIcon,
  project: ProjectIcon,
  automation: AutomationIcon,
  revenue: TrendingUpIcon,
  content: VideoIcon,
}

const SearchDropdown: React.FC<{ query: string; onNavigate: (path: string) => void }> = ({ query, onNavigate }) => {
  const { tasks, projects, contentItems, emails } = useAppState()
  const q = query.trim().toLowerCase()
  if (!q) return null

  const results: SearchResult[] = [
    ...tasks
      .filter(t => t.title.toLowerCase().includes(q) || t.project.toLowerCase().includes(q))
      .slice(0, 4)
      .map(t => ({ id: `task-${t.id}`, type: 'Task', label: t.title, sublabel: `${t.project} · ${getTaskDue(t)}`, path: '/tasks' })),
    ...projects
      .filter(p => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q))
      .slice(0, 4)
      .map(p => ({ id: `project-${p.id}`, type: 'Project', label: p.name, sublabel: p.description, path: '/projects' })),
    ...contentItems
      .filter(c => c.title.toLowerCase().includes(q))
      .slice(0, 4)
      .map(c => ({ id: `content-${c.id}`, type: 'Content', label: c.title, sublabel: `${c.platform} · ${c.status}`, path: '/content' })),
    ...emails
      .filter(e => e.subject.toLowerCase().includes(q) || e.sender.toLowerCase().includes(q) || e.preview.toLowerCase().includes(q))
      .slice(0, 4)
      .map(e => ({ id: `email-${e.id}`, type: 'Email', label: e.subject, sublabel: `From ${e.sender}`, path: '/inbox' })),
  ]

  const grouped = results.reduce<Record<string, SearchResult[]>>((acc, r) => {
    acc[r.type] = acc[r.type] || []
    acc[r.type].push(r)
    return acc
  }, {})

  return (
    <div className="absolute top-[calc(100%+6px)] left-0 right-0 bg-empire-bg-card border border-empire-border rounded-xl shadow-2xl backdrop-blur-xl z-50 max-h-[420px] overflow-y-auto animate-fade-in-scale">
      {results.length === 0 ? (
        <div className="px-4 py-6 text-center text-[13px] text-empire-text-muted">No results for "{query.trim()}"</div>
      ) : (
        <div className="py-2">
          {Object.entries(grouped).map(([type, items]) => (
            <div key={type} className="mb-1 last:mb-0">
              <div className="px-3.5 py-1 text-[10px] font-bold text-empire-text-dim uppercase tracking-wider">{type}s</div>
              {items.map(r => (
                <button
                  key={r.id}
                  onMouseDown={(e) => { e.preventDefault(); onNavigate(r.path) }}
                  className="w-full flex flex-col items-start px-3.5 py-2 hover:bg-empire-bg-tertiary transition-colors text-left cursor-pointer"
                >
                  <span className="text-[13px] text-white font-medium truncate max-w-full">{r.label}</span>
                  <span className="text-[11px] text-empire-text-muted truncate max-w-full">{r.sublabel}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const NotificationDropdown: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useAppState()
  const navigate = useNavigate()
  const unreadCount = notifications.filter(n => !n.read).length

  return (
    <div className="absolute top-[calc(100%+8px)] right-0 w-[340px] bg-empire-bg-card border border-empire-border rounded-xl shadow-2xl backdrop-blur-xl z-50 animate-fade-in-scale overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-empire-border">
        <span className="text-[13px] font-bold text-white">Notifications</span>
        {unreadCount > 0 && (
          <button
            onClick={markAllNotificationsRead}
            className="text-[11px] text-empire-green font-medium hover:text-empire-green-bright transition-colors cursor-pointer"
          >
            Mark all as read
          </button>
        )}
      </div>
      <div className="max-h-[380px] overflow-y-auto">
        {notifications.length === 0 && (
          <div className="px-4 py-8 text-center text-[13px] text-empire-text-muted">You're all caught up.</div>
        )}
        {notifications.map(n => {
          const Icon = notificationIcons[n.type] || SparklesIcon
          return (
            <button
              key={n.id}
              onClick={() => { markNotificationRead(n.id); navigate(n.link); onClose() }}
              className={`w-full flex items-start gap-2.5 px-4 py-3 border-b border-empire-border last:border-0 text-left hover:bg-empire-bg-tertiary transition-colors cursor-pointer ${
                n.read ? 'opacity-60' : ''
              }`}
            >
              <span className="w-8 h-8 rounded-lg bg-empire-green/10 border border-empire-border-green text-empire-green flex items-center justify-center flex-shrink-0">
                <Icon size={14} />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-semibold text-white truncate">{n.title}</span>
                  {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-empire-green flex-shrink-0" />}
                </div>
                <div className="text-[11px] text-empire-text-muted truncate">{n.detail}</div>
                <div className="text-[10px] text-empire-text-dim mt-0.5">{n.time}</div>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export const TopBar: React.FC = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const { showToast, notifications, openModal } = useAppState()
  const { authUser } = useAuth()
  const pageInfo = pageTitles[location.pathname] || { title: 'Empire HQ', subtitle: '' }
  const [searchFocused, setSearchFocused] = useState(false)
  const [searchValue, setSearchValue] = useState('')
  const [notifOpen, setNotifOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const unreadCount = notifications.filter(n => !n.read).length

  const goToSearchResult = (path: string) => {
    navigate(path)
    setSearchValue('')
    setSearchFocused(false)
    searchRef.current?.blur()
  }

  const handleSearchSubmit = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchValue.trim()) {
      showToast(`Searching for "${searchValue.trim()}"...`)
    }
    if (e.key === 'Escape') {
      setSearchValue('')
      searchRef.current?.blur()
    }
  }

  return (
    <header className="h-16 bg-empire-bg-secondary border-b border-empire-border flex items-center px-6 gap-5 flex-shrink-0 z-40">
      {/* Page Title */}
      <div className="flex flex-col min-w-0">
        <h1 className="text-lg font-bold text-white leading-tight">{pageInfo.title}</h1>
        <p className="text-[11px] text-empire-text-muted leading-tight">{pageInfo.subtitle}</p>
      </div>

      {/* Search */}
      <div className="flex-1 max-w-[480px] relative">
        <SearchIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-empire-text-dim" />
        <input
          ref={searchRef}
          type="text"
          placeholder="Search anything..."
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          onKeyDown={handleSearchSubmit}
          className={`
            w-full h-10 bg-empire-bg-tertiary border rounded-xl pl-10 pr-4 text-[13px] text-white font-[inherit] outline-none transition-all duration-150
            ${searchFocused ? 'border-empire-border-green shadow-[0_0_0_3px_rgba(34,197,94,0.1)]' : 'border-empire-border'}
          `}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setTimeout(() => setSearchFocused(false), 120)}
        />
        {searchFocused && searchValue.trim() && (
          <SearchDropdown query={searchValue} onNavigate={goToSearchResult} />
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        {/* Empire AI */}
        <button
          onClick={() => openModal('ai')}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-empire-green/5 border border-empire-green/20 text-[11px] font-semibold text-empire-green cursor-pointer hover:bg-empire-green/10 transition-colors"
        >
          <SparklesIcon size={13} />
          Empire AI
        </button>

        {/* Live Sync */}
        <div
          onClick={() => showToast('All integrations are synced and up to date.')}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-empire-green/5 border border-empire-green/20 text-[11px] font-semibold text-empire-green cursor-pointer hover:bg-empire-green/10 transition-colors"
        >
          <div className="w-1.5 h-1.5 rounded-full bg-empire-green animate-pulse-glow" />
          Live Sync
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setNotifOpen(o => !o)}
            className="w-[38px] h-[38px] rounded-xl bg-empire-bg-tertiary border border-empire-border flex items-center justify-center text-empire-text-secondary hover:border-empire-border-green hover:text-white hover:shadow-[0_0_8px_rgba(34,197,94,0.1)] transition-all relative cursor-pointer"
          >
            <BellIcon size={18} />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-empire-red rounded-full text-[9px] font-bold flex items-center justify-center text-white border-2 border-empire-bg-secondary">
                {unreadCount}
              </span>
            )}
          </button>
          {notifOpen && <NotificationDropdown onClose={() => setNotifOpen(false)} />}
          {notifOpen && <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />}
        </div>

        {/* Calendar Shortcut */}
        <button
          onClick={() => navigate('/calendar')}
          className="w-[38px] h-[38px] rounded-xl bg-empire-bg-tertiary border border-empire-border flex items-center justify-center text-empire-text-secondary hover:border-empire-border-green hover:text-white hover:shadow-[0_0_8px_rgba(34,197,94,0.1)] transition-all cursor-pointer"
        >
          <CalendarIcon size={18} />
        </button>

        {/* Avatar */}
        <div
          onClick={() => navigate('/settings')}
          className="w-9 h-9 rounded-full bg-gradient-to-br from-empire-green to-empire-green-dim flex items-center justify-center font-bold text-[13px] text-empire-bg cursor-pointer border-2 border-empire-border-green hover:shadow-[0_0_12px_rgba(34,197,94,0.4)] transition-all overflow-hidden"
        >
          {authUser?.avatarUrl ? (
            <img src={authUser.avatarUrl} alt={authUser.name} className="w-full h-full object-cover" />
          ) : (
            authUser?.initials || mockUser.avatar
          )}
        </div>
      </div>
    </header>
  )
}

export const QuickActionMenuItems: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { openModal } = useAppState()

  const items: { icon: React.FC<{ size?: number; className?: string }>; label: string; action: () => void }[] = [
    { icon: MailIcon, label: 'Send Email', action: () => openModal('email') },
    { icon: CheckSquareIcon, label: 'Create Task', action: () => openModal('task') },
    { icon: CalendarIcon, label: 'Add Event', action: () => openModal('event') },
    { icon: RocketIcon, label: 'New Project', action: () => openModal('project') },
  ]

  return (
    <>
      {items.map(item => {
        const Icon = item.icon
        return (
          <button
            key={item.label}
            onClick={() => { item.action(); onDone() }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] text-empire-text-secondary hover:bg-empire-bg-tertiary hover:text-white transition-all text-left cursor-pointer"
          >
            <Icon size={16} />
            {item.label}
          </button>
        )
      })}
      <div className="h-px bg-empire-border my-1" />
      <button
        onClick={() => { openModal('ai'); onDone() }}
        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] text-empire-green hover:bg-empire-green/10 transition-all text-left cursor-pointer"
      >
        <SparklesIcon size={16} />
        Ask Empire AI
      </button>
    </>
  )
}

export const QuickActionButton: React.FC = () => {
  const [open, setOpen] = useState(false)

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="btn-primary fixed bottom-6 right-6 z-50 shadow-[0_0_20px_rgba(34,197,94,0.3)]"
      >
        <PlusIcon size={16} />
        Quick Action
      </button>

      {open && (
        <div className="fixed bottom-20 right-6 z-50 bg-empire-bg-card border border-empire-border rounded-2xl p-2 shadow-2xl animate-fade-in-scale backdrop-blur-xl min-w-[200px]">
          <QuickActionMenuItems onDone={() => setOpen(false)} />
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
      )}
    </div>
  )
}

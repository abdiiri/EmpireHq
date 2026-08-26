export const user = {
  name: 'Alex Empire',
  email: 'alex@empirehq.com',
  avatar: 'AE',
  plan: 'Pro Plan',
  timezone: 'GMT +3:00 Nairobi',
  bio: 'Building my empire one day at a time.',
  memberSince: 'May 2025',
}

export type EmailThreadMessage = {
  id: number
  from: 'them' | 'me'
  sender: string
  body: string
  time: string
}

export type EmailItem = {
  id: number
  sender: string
  avatar: string
  avatarColor: string
  subject: string
  preview: string
  time: string
  unread: boolean
  starred: boolean
  important: boolean
  category: string
  thread: EmailThreadMessage[]
}

export const emails: EmailItem[] = []

export const emailFilterDefs = [
  { id: 'needs-reply', label: 'Needs Reply' },
  { id: 'clients', label: 'Clients' },
  { id: 'collaborators', label: 'Collaborators' },
  { id: 'updates', label: 'Updates' },
  { id: 'promotions', label: 'Promotions' },
  { id: 'social', label: 'Social' },
]

export type ContentItem = {
  id: number
  title: string
  platform: string
  views: string
  engagement: string
  status: string
  date: string
  duration: string
}

export const contentItems: ContentItem[] = []

export const contentCalendar = [
  { day: 'Wed', date: '21', active: true },
  { day: 'Thu', date: '22', active: false },
  { day: 'Fri', date: '23', active: false },
  { day: 'Sat', date: '24', active: false },
  { day: 'Sun', date: '25', active: false },
  { day: 'Mon', date: '26', active: false },
  { day: 'Tue', date: '27', active: false },
]

export type ProjectChecklistItem = {
  id: number
  title: string
  done: boolean
}

export type ProjectItem = {
  id: number
  name: string
  description: string
  progress: number
  deadline: string
  status: string
  icon: string
  team: string[]
  checklist: ProjectChecklistItem[]
}

export const projects: ProjectItem[] = []

export type RecurrenceFreq = 'none' | 'daily' | 'weekly' | 'monthly'

export type CalendarEventItem = {
  id: number
  title: string
  time: string
  duration: string
  type: string
  day: number
  recurrence: RecurrenceFreq
}

export const calendarEvents: CalendarEventItem[] = []

export const calendarWeekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const calendarDays = [19, 20, 21, 22, 23, 24, 25]

export type TaskItem = {
  id: number
  title: string
  category: string
  priority: string
  due: string
  project: string
  status: string
  parentId: number | null
  dependsOn: number[]
  recurrence: RecurrenceFreq
}

export const tasks: TaskItem[] = []

export type AutomationItem = {
  id: number
  name: string
  trigger: string
  action: string
  status: string
}

export const automations: AutomationItem[] = []

export const automationWorkflow = [
  { type: 'trigger', label: 'New Gmail email', icon: 'mail' },
  { type: 'condition', label: 'Email contains "client"', icon: 'filter' },
  { type: 'action', label: 'Create task', icon: 'check-square' },
  { type: 'action', label: 'Add to project', icon: 'folder' },
  { type: 'action', label: 'Notify me', icon: 'bell' },
]

export const integrations = [
  { name: 'Gmail', connected: true, icon: 'mail' },
  { name: 'Google Calendar', connected: true, icon: 'calendar' },
  { name: 'Outlook', connected: false, icon: 'mail' },
  { name: 'YouTube', connected: true, icon: 'youtube' },
  { name: 'Instagram', connected: true, icon: 'instagram' },
  { name: 'TikTok', connected: false, icon: 'music' },
  { name: 'Facebook', connected: true, icon: 'facebook' },
]

export const notificationSettings = [
  { label: 'Email notifications', enabled: true },
  { label: 'Task reminders', enabled: true },
  { label: 'Project updates', enabled: true },
  { label: 'Revenue alerts', enabled: false },
  { label: 'Automation alerts', enabled: true },
]

export type NotificationItem = {
  id: number
  type: string
  title: string
  detail: string
  time: string
  read: boolean
  link: string
}

export const notifications: NotificationItem[] = []

export const navItems = [
  { id: 'home', label: 'Home', icon: 'Home', path: '/' },
  { id: 'inbox', label: 'Inbox', icon: 'Mail', path: '/inbox', badge: 3 },
  { id: 'content', label: 'Content', icon: 'Video', path: '/content' },
  { id: 'projects', label: 'Projects', icon: 'Rocket', path: '/projects' },
  { id: 'calendar', label: 'Calendar', icon: 'Calendar', path: '/calendar' },
  { id: 'analytics', label: 'Analytics', icon: 'BarChart3', path: '/analytics' },
  { id: 'tasks', label: 'Tasks', icon: 'CheckSquare', path: '/tasks' },
  { id: 'automations', label: 'Automations', icon: 'Zap', path: '/automations' },
  { id: 'settings', label: 'Settings', icon: 'Settings', path: '/settings' },
]

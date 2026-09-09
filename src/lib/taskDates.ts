// Helpers for tasks that repeat on specific weekdays (e.g. "every Monday").
// Kept separate from the rest of the (mostly free-text) task date handling
// so this piece works with real calendar dates.

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// Today at midnight, using the real system clock.
export const todayDate = (): Date => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

export const toISODate = (date: Date): string => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const parseISODate = (iso: string): Date => {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y || 1970, (m || 1) - 1, d || 1)
  date.setHours(0, 0, 0, 0)
  return date
}

// The next date on/after `from` (or strictly after it, when completing the
// current occurrence) that falls on one of `days` (0=Sun..6=Sat) — and never
// earlier than `notBefore`, which is the day the recurring task was created.
// This is what keeps a task from "retroactively" showing up on days before
// it existed.
export const nextWeekdayOccurrence = (
  from: Date,
  days: number[],
  notBefore: Date,
  strictlyAfter = false,
): Date | null => {
  if (!days.length) return null
  const start = new Date(Math.max(from.getTime(), notBefore.getTime()))
  start.setHours(0, 0, 0, 0)
  const beginOffset = strictlyAfter && from.getTime() >= notBefore.getTime() ? 1 : 0
  for (let i = beginOffset; i < 8; i++) {
    const candidate = new Date(start)
    candidate.setDate(candidate.getDate() + i)
    if (days.includes(candidate.getDay())) return candidate
  }
  return null
}

export const formatDueDate = (date: Date): string => {
  const today = todayDate()
  const diffDays = Math.round((date.getTime() - today.getTime()) / 86400000)
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Tomorrow'
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

// A minimal shape covering just what these helpers need from a Task, so this
// module doesn't have to import the (circularly-dependent) AppState types.
export interface WeekdayRecurringTask {
  due: string
  recurrence: string
  recurrenceDays?: number[]
  startDate?: string
}

// The due label to actually show/filter on. For "weekly on specific days"
// tasks this is computed live from real dates; everything else keeps using
// the plain free-text `due` field as before.
export const getTaskDue = (task: WeekdayRecurringTask): string => {
  if (task.recurrence === 'weekly' && task.recurrenceDays && task.recurrenceDays.length > 0) {
    const start = task.startDate ? parseISODate(task.startDate) : todayDate()
    const occurrence = nextWeekdayOccurrence(todayDate(), task.recurrenceDays, start)
    if (occurrence) return formatDueDate(occurrence)
  }
  return task.due
}

// Whether a "weekly on specific days" recurring item (task or calendar
// event) should be considered active on the given real calendar date —
// i.e. the date's weekday is one of the chosen days, the date isn't
// earlier than when the series started, and (if given) isn't later than
// the day the series ends.
export const isWeekdayRecurrenceActiveOn = (
  date: Date,
  recurrenceDays: number[],
  startDate: Date,
  endDate?: Date | null,
): boolean => {
  if (!recurrenceDays.length) return false
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const start = new Date(startDate)
  start.setHours(0, 0, 0, 0)
  if (d.getTime() < start.getTime()) return false
  if (endDate) {
    const end = new Date(endDate)
    end.setHours(0, 0, 0, 0)
    if (d.getTime() > end.getTime()) return false
  }
  return recurrenceDays.includes(d.getDay())
}

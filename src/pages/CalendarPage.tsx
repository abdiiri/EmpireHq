import React, { useState } from 'react'
import { PlusIcon, ChevronLeftIcon, ChevronRightIcon, RepeatIcon } from '../components/Icons'
import { calendarWeekDays } from '../data/mockData'
import { useAppState, CalendarEventT } from '../state/AppState'
import { toISODate, parseISODate, todayDate as anchoredToday, isWeekdayRecurrenceActiveOn } from '../lib/taskDates'

const eventColors: Record<string, { bg: string; text: string }> = {
  meeting: { bg: 'bg-cyan-500/20', text: 'text-cyan-300' },
  content: { bg: 'bg-purple-500/20', text: 'text-purple-300' },
  call: { bg: 'bg-blue-500/20', text: 'text-blue-300' },
  review: { bg: 'bg-empire-green/20', text: 'text-empire-green-bright' },
  publish: { bg: 'bg-empire-amber/20', text: 'text-empire-amber-bright' },
}

type Occurrence = CalendarEventT & { isRecurringInstance: boolean }

// Compact event indicator used in the Day/Week/Month grids — a small green
// dot plus the title, replacing the old per-type colored pill so every
// event reads consistently at a glance. (The "Upcoming Events" sidebar
// still uses eventColors per type, which is a separate, more detailed list.)
const EventChip: React.FC<{ event: Occurrence; onEdit: (e: React.MouseEvent) => void; size?: 'sm' | 'md' }> = ({ event, onEdit, size = 'sm' }) => {
  const recurring = event.recurrence && event.recurrence !== 'none'
  const isSmall = size === 'sm'
  return (
    <div
      title={recurring ? `Repeats ${event.recurrence} — click to edit` : 'Click to edit'}
      onClick={onEdit}
      className={`flex items-center rounded cursor-pointer text-empire-text-secondary hover:text-white hover:bg-empire-green/[0.08] transition-all truncate ${
        isSmall ? 'gap-1 px-1 py-0.5 text-[10px]' : 'gap-1.5 px-2.5 py-1.5 text-xs'
      }`}
    >
      <span className={`rounded-full bg-empire-green flex-shrink-0 ${isSmall ? 'w-1.5 h-1.5' : 'w-2 h-2'}`} />
      {recurring && <RepeatIcon size={isSmall ? 9 : 11} className="flex-shrink-0 text-empire-text-dim" />}
      <span className="truncate font-medium">{event.title}</span>
    </div>
  )
}

// Non-weekday recurrence (daily/monthly/none) and weekday-based weekly
// recurrence both now anchor on the event's real `startDate` (an ISO date
// picked in the Add/Edit Event form), and both respect an optional
// `endDate` after which the series stops appearing. A single, non-repeating
// event ('none') only ever shows on its one chosen date.
const expandEvents = (events: CalendarEventT[], dates: Date[]): Record<string, Occurrence[]> => {
  const byDate: Record<string, Occurrence[]> = {}
  for (const date of dates) byDate[toISODate(date)] = []
  for (const event of events) {
    const start = event.startDate ? parseISODate(event.startDate) : anchoredToday()
    const end = event.endDate ? parseISODate(event.endDate) : null

    if (event.recurrence === 'weekly' && event.recurrenceDays && event.recurrenceDays.length > 0) {
      for (const date of dates) {
        if (isWeekdayRecurrenceActiveOn(date, event.recurrenceDays, start, end)) {
          byDate[toISODate(date)]?.push({ ...event, isRecurringInstance: toISODate(date) !== event.startDate })
        }
      }
    } else if (event.recurrence === 'daily') {
      for (const date of dates) {
        if (date >= start && (!end || date <= end)) {
          byDate[toISODate(date)]?.push({ ...event, isRecurringInstance: toISODate(date) !== event.startDate })
        }
      }
    } else if (event.recurrence === 'monthly') {
      for (const date of dates) {
        if (date.getDate() === event.day && date >= start && (!end || date <= end)) {
          byDate[toISODate(date)]?.push({ ...event, isRecurringInstance: toISODate(date) !== event.startDate })
        }
      }
    } else {
      // 'none' — a single occurrence on the exact chosen date.
      for (const date of dates) {
        if (toISODate(date) === event.startDate) {
          byDate[toISODate(date)]?.push({ ...event, isRecurringInstance: false })
        }
      }
    }
  }
  return byDate
}

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

// Monday-start week (matches calendarWeekDays = ['Mon', ... 'Sun']).
const startOfWeek = (date: Date) => {
  const d = new Date(date)
  const day = d.getDay() // 0 = Sun .. 6 = Sat
  const diff = (day === 0 ? -6 : 1) - day
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d
}

const addDays = (date: Date, n: number) => {
  const d = new Date(date)
  d.setDate(d.getDate() + n)
  return d
}

const monthLabel = (date: Date) => date.toLocaleString(undefined, { month: 'long', year: 'numeric' })

// Full month grid, Monday-start, with leading blanks for days that
// belong to the previous month so the week columns line up.
const buildMonthGrid = (date: Date): (Date | null)[] => {
  const year = date.getFullYear()
  const month = date.getMonth()
  const firstDay = new Date(year, month, 1)
  const startOffset = (firstDay.getDay() + 6) % 7 // Monday = 0
  const totalDays = new Date(year, month + 1, 0).getDate()
  const cells: (Date | null)[] = []
  for (let i = 0; i < startOffset; i++) cells.push(null)
  for (let d = 1; d <= totalDays; d++) cells.push(new Date(year, month, d))
  return cells
}

const CalendarPage: React.FC = () => {
  const { calendarEvents, openModal, showToast } = useAppState()
  const [view, setView] = useState('week')
  // Anchors whichever range is currently displayed (a specific day, the
  // week containing it, or the month containing it) — always starts on
  // the real system date, and Prev/Next move it from there.
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const views = ['Day', 'Week', 'Month']
  const today = new Date()

  const weekStart = startOfWeek(currentDate)
  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const monthGrid = buildMonthGrid(currentDate)

  const daysForEvents = view === 'month'
    ? monthGrid.filter((d): d is Date => d !== null)
    : weekDates
  const eventsByDay = expandEvents(calendarEvents, daysForEvents)

  const goPrev = () => {
    const d = new Date(currentDate)
    if (view === 'month') d.setMonth(d.getMonth() - 1)
    else if (view === 'week') d.setDate(d.getDate() - 7)
    else d.setDate(d.getDate() - 1)
    setCurrentDate(d)
  }
  const goNext = () => {
    const d = new Date(currentDate)
    if (view === 'month') d.setMonth(d.getMonth() + 1)
    else if (view === 'week') d.setDate(d.getDate() + 7)
    else d.setDate(d.getDate() + 1)
    setCurrentDate(d)
  }
  const goToday = () => setCurrentDate(new Date())

  const dayViewDate = view === 'day' ? currentDate : today

  return (
    <div className="animate-fade-in h-[calc(100vh-112px)]">
      <div className="grid grid-cols-[1fr_300px] gap-4 h-full">
        {/* Main Calendar */}
        <div className="card flex flex-col overflow-hidden p-0">
          {/* Toolbar */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-empire-border">
            <div className="flex items-center gap-2">
              <button onClick={goPrev} className="w-8 h-8 rounded-lg bg-empire-bg-tertiary border border-empire-border flex items-center justify-center text-empire-text-secondary hover:border-empire-border-green hover:text-white transition-all cursor-pointer">
                <ChevronLeftIcon size={16} />
              </button>
              <span className="text-base font-bold text-white mx-1">{monthLabel(currentDate)}</span>
              <button onClick={goNext} className="w-8 h-8 rounded-lg bg-empire-bg-tertiary border border-empire-border flex items-center justify-center text-empire-text-secondary hover:border-empire-border-green hover:text-white transition-all cursor-pointer">
                <ChevronRightIcon size={16} />
              </button>
              <button onClick={goToday} className="ml-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-empire-text-secondary border border-empire-border hover:border-empire-border-green hover:text-white transition-all cursor-pointer">
                Today
              </button>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex gap-0.5 bg-empire-bg-tertiary rounded-xl p-0.5 border border-empire-border">
                {views.map(v => (
                  <button
                    key={v}
                    onClick={() => setView(v.toLowerCase())}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      view === v.toLowerCase()
                        ? 'bg-empire-bg-card text-empire-green border border-empire-border-green shadow-[0_0_8px_rgba(34,197,94,0.08)]'
                        : 'text-empire-text-muted hover:text-empire-text-secondary'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <button onClick={() => openModal('event')} className="btn-primary text-xs">
                <PlusIcon size={14} />
                Add Event
              </button>
            </div>
          </div>

          {view !== 'week' && (
            <div className="px-5 py-2 text-[11px] text-empire-text-muted border-b border-empire-border bg-empire-bg-tertiary/40">
              {view === 'day'
                ? `Day view — showing ${dayViewDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}.`
                : `Month view — ${monthLabel(currentDate)}.`}
            </div>
          )}

          {/* Week Header */}
          <div className="grid grid-cols-7 py-2.5 border-b border-empire-border">
            {calendarWeekDays.map(day => (
              <div key={day} className="text-center text-[11px] font-semibold text-empire-text-muted uppercase tracking-wider">
                {day}
              </div>
            ))}
          </div>

          {view === 'day' ? (
            /* Day View — single column for the anchored day */
            <div className="flex-1 overflow-y-auto p-4">
              <div className="text-sm font-semibold text-white mb-3">
                {dayViewDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
              </div>
              <div
                onClick={() => openModal('event', { day: dayViewDate.getDate(), startDate: toISODate(dayViewDate) })}
                className="rounded-xl border border-empire-border p-3 min-h-[300px] cursor-pointer hover:bg-empire-green/[0.03] transition-all space-y-1.5"
              >
                {(eventsByDay[toISODate(dayViewDate)] || []).map(event => (
                  <EventChip
                    key={`${event.id}-${dayViewDate.getDate()}`}
                    event={event}
                    size="md"
                    onEdit={(e) => { e.stopPropagation(); openModal('event', event) }}
                  />
                ))}
                {(eventsByDay[toISODate(dayViewDate)] || []).length === 0 && (
                  <div className="text-xs text-empire-text-muted">No events today. Click to add one.</div>
                )}
              </div>
            </div>
          ) : view === 'month' ? (
            /* Month View — real days-in-month grid. Scrolls internally so
               months with 6 rows (the last week can spill past the card's
               fixed height) never get clipped. */
            <div className="grid grid-cols-7 flex-1 auto-rows-fr overflow-y-auto">
              {monthGrid.map((date, i) => {
                if (!date) {
                  return <div key={`blank-${i}`} className={`border-r border-b border-empire-border bg-empire-bg-tertiary/20 ${(i % 7) === 6 ? 'border-r-0' : ''}`} />
                }
                const dayEvents = eventsByDay[toISODate(date)] || []
                const isToday = isSameDay(date, today)
                return (
                  <div
                    key={date.toISOString()}
                    onClick={() => openModal('event', { day: date.getDate(), startDate: toISODate(date) })}
                    className={`border-r border-b border-empire-border p-2 min-h-[90px] cursor-pointer transition-all ${
                      isToday ? 'bg-empire-green/[0.06]' : 'hover:bg-empire-green/[0.03]'
                    } ${(i % 7) === 6 ? 'border-r-0' : ''}`}
                  >
                    <div className={`w-6.5 h-6.5 rounded-full flex items-center justify-center text-xs font-semibold ${
                      isToday ? 'bg-empire-green text-empire-bg' : 'text-white'
                    }`}>
                      {date.getDate()}
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {dayEvents.map(event => (
                        <EventChip
                          key={`${event.id}-${date.getDate()}`}
                          event={event}
                          onEdit={(e) => { e.stopPropagation(); openModal('event', event) }}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            /* Week View — real Mon–Sun dates for the anchored week */
            <div className="grid grid-cols-7 flex-1 overflow-y-auto">
              {weekDates.map((date, i) => {
                const dayEvents = eventsByDay[toISODate(date)] || []
                const isToday = isSameDay(date, today)
                return (
                  <div
                    key={date.toISOString()}
                    onClick={() => openModal('event', { day: date.getDate(), startDate: toISODate(date) })}
                    className={`border-r border-b border-empire-border p-2 min-h-[100px] cursor-pointer transition-all ${
                      isToday ? 'bg-empire-green/[0.06]' : 'hover:bg-empire-green/[0.03]'
                    } ${i === 6 ? 'border-r-0' : ''}`}
                  >
                    <div className={`w-6.5 h-6.5 rounded-full flex items-center justify-center text-xs font-semibold ${
                      isToday ? 'bg-empire-green text-empire-bg' : 'text-white'
                    }`}>
                      {date.getDate()}
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {dayEvents.map(event => (
                        <EventChip
                          key={`${event.id}-${date.getDate()}`}
                          event={event}
                          onEdit={(e) => { e.stopPropagation(); openModal('event', event) }}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="flex flex-col gap-4">
          {/* Mini Calendar — always shows the month containing currentDate */}
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold text-white">{monthLabel(currentDate)}</span>
              <div className="flex gap-1">
                <button onClick={goPrev} className="w-6 h-6 rounded flex items-center justify-center text-empire-text-muted hover:text-white transition-colors cursor-pointer">
                  <ChevronLeftIcon size={12} />
                </button>
                <button onClick={goNext} className="w-6 h-6 rounded flex items-center justify-center text-empire-text-muted hover:text-white transition-colors cursor-pointer">
                  <ChevronRightIcon size={12} />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {['M','T','W','T','F','S','S'].map((d, i) => (
                <div key={i} className="aspect-square flex items-center justify-center text-[10px] text-empire-text-muted font-medium">
                  {d}
                </div>
              ))}
              {monthGrid.map((date, i) => {
                if (!date) return <div key={`mini-blank-${i}`} />
                const isToday = isSameDay(date, today)
                const hasEvent = (eventsByDay[toISODate(date)] || []).length > 0
                return (
                  <div
                    key={date.toISOString()}
                    onClick={() => { setView('day'); setCurrentDate(date) }}
                    className={`aspect-square flex items-center justify-center text-[11px] rounded-md cursor-pointer transition-all relative ${
                      isToday
                        ? 'bg-empire-green text-empire-bg font-bold'
                        : hasEvent
                        ? 'text-empire-text-secondary'
                        : 'text-empire-text-secondary hover:bg-empire-bg-tertiary'
                    }`}
                  >
                    {date.getDate()}
                    {hasEvent && !isToday && (
                      <div className="absolute bottom-1 w-1 h-1 rounded-full bg-empire-green" />
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Upcoming Events */}
          <div className="card flex-1 overflow-y-auto">
            <h3 className="text-sm font-semibold text-white mb-3">Upcoming Events</h3>
            <div className="space-y-0">
              {calendarEvents.length === 0 && (
                <p className="text-xs text-empire-text-muted py-2">No events yet — click a day to add one.</p>
              )}
              {calendarEvents.slice(0, 8).map(event => {
                const style = eventColors[event.type] || eventColors.meeting
                return (
                  <div
                    key={event.id}
                    onClick={() => openModal('event', event)}
                    className="flex gap-2.5 py-2.5 border-b border-empire-border last:border-0 cursor-pointer hover:pl-1 transition-all"
                  >
                    <div className="w-11 text-center flex-shrink-0">
                      <div className="text-sm font-bold text-white">{event.time.split(' ')[0]}</div>
                      <div className="text-[10px] text-empire-text-muted">{event.time.split(' ')[1]}</div>
                    </div>
                    <div className={`w-2 h-2 rounded-full flex-shrink-0 mt-1 ${style.bg.replace('/20', '')}`} />
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-semibold text-white truncate flex items-center gap-1">
                        {event.title}
                        {event.recurrence && event.recurrence !== 'none' && (
                          <RepeatIcon size={10} className="text-empire-text-dim flex-shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] text-empire-text-muted">{event.duration}</div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CalendarPage
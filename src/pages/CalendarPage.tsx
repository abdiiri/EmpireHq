import React, { useState } from 'react'
import { PlusIcon, ChevronLeftIcon, ChevronRightIcon, ClockIcon, RepeatIcon } from '../components/Icons'
import { calendarWeekDays, calendarDays } from '../data/mockData'
import { useAppState, CalendarEventT } from '../state/AppState'

const eventColors: Record<string, { bg: string; text: string }> = {
  meeting: { bg: 'bg-cyan-500/20', text: 'text-cyan-300' },
  content: { bg: 'bg-purple-500/20', text: 'text-purple-300' },
  call: { bg: 'bg-blue-500/20', text: 'text-blue-300' },
  review: { bg: 'bg-empire-green/20', text: 'text-empire-green-bright' },
  publish: { bg: 'bg-empire-amber/20', text: 'text-empire-amber-bright' },
}

type Occurrence = CalendarEventT & { isRecurringInstance: boolean }

// Expands recurring events into their occurrences across the visible demo
// week (May 19–25). Daily events fan out to every day on/after their base
// day; weekly/monthly events only have one occurrence in this short demo
// range, so they're shown once on their base day with a repeat badge.
const expandEvents = (events: CalendarEventT[], days: number[]): Record<number, Occurrence[]> => {
  const byDay: Record<number, Occurrence[]> = {}
  for (const day of days) byDay[day] = []
  for (const event of events) {
    if (event.recurrence === 'daily') {
      for (const day of days) {
        if (day >= event.day) byDay[day]?.push({ ...event, day, isRecurringInstance: day !== event.day })
      }
    } else {
      if (byDay[event.day]) byDay[event.day].push({ ...event, isRecurringInstance: false })
    }
  }
  return byDay
}

const CalendarPage: React.FC = () => {
  const { calendarEvents, openModal, showToast } = useAppState()
  const [view, setView] = useState('week')
  const views = ['Day', 'Week', 'Month']

  const eventsByDay = expandEvents(calendarEvents, calendarDays)

  const outOfRangeNotice = () => showToast('This demo calendar only includes sample events for May 19–25, 2025.')

  return (
    <div className="animate-fade-in h-[calc(100vh-112px)]">
      <div className="grid grid-cols-[1fr_300px] gap-4 h-full">
        {/* Main Calendar */}
        <div className="card flex flex-col overflow-hidden p-0">
          {/* Toolbar */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-empire-border">
            <div className="flex items-center gap-2">
              <button onClick={outOfRangeNotice} className="w-8 h-8 rounded-lg bg-empire-bg-tertiary border border-empire-border flex items-center justify-center text-empire-text-secondary hover:border-empire-border-green hover:text-white transition-all cursor-pointer">
                <ChevronLeftIcon size={16} />
              </button>
              <span className="text-base font-bold text-white mx-3">May 2025</span>
              <button onClick={outOfRangeNotice} className="w-8 h-8 rounded-lg bg-empire-bg-tertiary border border-empire-border flex items-center justify-center text-empire-text-secondary hover:border-empire-border-green hover:text-white transition-all cursor-pointer">
                <ChevronRightIcon size={16} />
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
              {view === 'day' ? 'Day view — showing today, May 21, 2025.' : 'Month view — this demo only has sample data for May 19–25.'}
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

          {/* Week Grid */}
          <div className="grid grid-cols-7 flex-1">
            {calendarDays.map((day, i) => {
              const dayEvents = eventsByDay[day] || []
              const isToday = day === 21
              return (
                <div
                  key={day}
                  onClick={() => openModal('event', { day })}
                  className={`border-r border-b border-empire-border p-2 min-h-[100px] cursor-pointer transition-all ${
                    isToday ? 'bg-empire-green/[0.06]' : 'hover:bg-empire-green/[0.03]'
                  } ${i === 6 ? 'border-r-0' : ''}`}
                >
                  <div className={`w-6.5 h-6.5 rounded-full flex items-center justify-center text-xs font-semibold ${
                    isToday ? 'bg-empire-green text-empire-bg' : 'text-white'
                  }`}>
                    {day}
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {dayEvents.map(event => {
                      const style = eventColors[event.type] || eventColors.meeting
                      const recurring = event.recurrence && event.recurrence !== 'none'
                      return (
                        <div
                          key={`${event.id}-${day}`}
                          title={recurring ? `Repeats ${event.recurrence}` : undefined}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium truncate cursor-pointer hover:brightness-125 transition-all flex items-center gap-1 ${style.bg} ${style.text}`}
                        >
                          {recurring && <RepeatIcon size={9} className="flex-shrink-0" />}
                          <span className="truncate">{event.title}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Sidebar */}
        <div className="flex flex-col gap-4">
          {/* Mini Calendar */}
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold text-white">May 2025</span>
              <div className="flex gap-1">
                <button onClick={outOfRangeNotice} className="w-6 h-6 rounded flex items-center justify-center text-empire-text-muted hover:text-white transition-colors cursor-pointer">
                  <ChevronLeftIcon size={12} />
                </button>
                <button onClick={outOfRangeNotice} className="w-6 h-6 rounded flex items-center justify-center text-empire-text-muted hover:text-white transition-colors cursor-pointer">
                  <ChevronRightIcon size={12} />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {['S','M','T','W','T','F','S'].map((d, i) => (
                <div key={i} className="aspect-square flex items-center justify-center text-[10px] text-empire-text-muted font-medium">
                  {d}
                </div>
              ))}
              {Array.from({ length: 31 }).map((_, i) => {
                const day = i + 1
                const isToday = day === 21
                const hasEvent = (eventsByDay[day] || []).length > 0
                return (
                  <div
                    key={day}
                    onClick={() => openModal('event', { day: Math.min(Math.max(day, 19), 25) })}
                    className={`aspect-square flex items-center justify-center text-[11px] rounded-md cursor-pointer transition-all relative ${
                      isToday
                        ? 'bg-empire-green text-empire-bg font-bold'
                        : hasEvent
                        ? 'text-empire-text-secondary'
                        : 'text-empire-text-secondary hover:bg-empire-bg-tertiary'
                    }`}
                  >
                    {day}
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
              {calendarEvents.slice(0, 8).map(event => {
                const style = eventColors[event.type] || eventColors.meeting
                return (
                  <div key={event.id} className="flex gap-2.5 py-2.5 border-b border-empire-border last:border-0 cursor-pointer hover:pl-1 transition-all">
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

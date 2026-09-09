import React, { useState } from 'react'
import { PlusIcon, CheckIcon, ClockIcon, TrendingUpIcon, RocketIcon, MailIcon, VideoIcon, CalendarIcon, GripVerticalIcon, LockIcon, RepeatIcon, CornerDownRightIcon, MessageSquareIcon, PencilIcon, TrashIcon } from '../components/Icons'
import { useAppState, Task } from '../state/AppState'
import { getTaskDue, WEEKDAY_LABELS } from '../lib/taskDates'

const priorityColors: Record<string, { bg: string; text: string }> = {
  high: { bg: 'bg-empire-red/15', text: 'text-empire-red' },
  medium: { bg: 'bg-empire-amber/15', text: 'text-empire-amber' },
  low: { bg: 'bg-empire-green/15', text: 'text-empire-green' },
}

const categoryIcons: Record<string, React.ReactNode> = {
  Email: <MailIcon size={12} />,
  Content: <VideoIcon size={12} />,
  Work: <RocketIcon size={12} />,
  Design: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m12 19 7-7 3 3-7 7-3-3z"/><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/></svg>,
  Analytics: <TrendingUpIcon size={12} />,
}

const TaskSummaryRing: React.FC<{ total: number; completed: number; inProgress: number; pending: number }> = ({ total, completed, inProgress, pending }) => {
  const circumference = 2 * Math.PI * 45
  const completedOffset = total ? circumference - (completed / total) * circumference : circumference
  const inProgressOffset = total ? circumference - ((completed + inProgress) / total) * circumference : circumference

  return (
    <div className="flex items-center gap-6">
      <div className="w-32 h-32 relative flex-shrink-0">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8" />
          <circle
            cx="50" cy="50" r="45" fill="none" stroke="#22c55e" strokeWidth="8" strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={completedOffset}
            className="transition-all duration-1000"
          />
          <circle
            cx="50" cy="50" r="45" fill="none" stroke="#f59e0b" strokeWidth="8" strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={inProgressOffset}
            className="transition-all duration-1000"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-black text-white font-mono">{total}</span>
          <span className="text-[10px] text-empire-text-muted">Total</span>
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-empire-green" />
          <span className="text-xs text-empire-text-secondary">Completed: {completed}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-empire-amber" />
          <span className="text-xs text-empire-text-secondary">In Progress: {inProgress}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-empire-text-dim" />
          <span className="text-xs text-empire-text-secondary">Pending: {pending}</span>
        </div>
      </div>
    </div>
  )
}

const recurrenceLabels: Record<string, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
}

const TasksPage: React.FC = () => {
  const { tasks: taskList, toggleTask, addTask, openModal, reorderTasks, openComments, deleteTask } = useAppState()
  const [activeTab, setActiveTab] = useState('all-tasks')
  const [draggedId, setDraggedId] = useState<number | null>(null)
  const [dragOverId, setDragOverId] = useState<number | null>(null)
  const tabs = ['All Tasks', 'My Tasks', 'Today', 'This Week', 'Overdue']

  const filteredTasks = taskList.filter(task => {
    const due = getTaskDue(task)
    if (activeTab === 'today') return due === 'Today'
    if (activeTab === 'this-week') return due !== 'Today'
    if (activeTab === 'overdue') return due === 'May 20'
    return true
  })

  const taskSummary = {
    total: taskList.length,
    completed: taskList.filter(t => t.status === 'completed').length,
    inProgress: taskList.filter(t => t.status === 'in-progress').length,
    pending: taskList.filter(t => t.status === 'pending').length,
  }
  const dueTodayCount = taskList.filter(t => t.status !== 'completed' && getTaskDue(t) === 'Today').length
  // This demo's "today" is May 21 (see CalendarPage) — a "May N" due date before
  // that is overdue. Dates outside the demo's May range aren't treated as overdue.
  const overdueCount = taskList.filter(t => {
    const due = getTaskDue(t)
    if (t.status === 'completed' || due === 'Today') return false
    const match = due.match(/^May (\d+)$/)
    return match ? Number(match[1]) < 21 : false
  }).length

  const subtasksOf = (parentId: number) => taskList.filter(t => t.parentId === parentId)
  const blockersOf = (task: Task) =>
    (task.dependsOn || [])
      .map(depId => taskList.find(t => t.id === depId))
      .filter((d): d is Task => !!d && d.status !== 'completed')
  // Top-level tasks that pass the active tab filter, plus any subtasks whose
  // parent didn't pass the filter (shown standalone with a "part of" tag).
  const topLevelFiltered = filteredTasks.filter(t => !t.parentId)
  const visibleParentIds = new Set(topLevelFiltered.map(t => t.id))
  const orphanSubtasks = filteredTasks.filter(t => t.parentId && !visibleParentIds.has(t.parentId))

  const handleDragStart = (e: React.DragEvent, id: number) => {
    setDraggedId(id)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(id))
  }
  const handleDragOver = (e: React.DragEvent, id: number) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (id !== dragOverId) setDragOverId(id)
  }
  const handleDrop = (e: React.DragEvent, id: number) => {
    e.preventDefault()
    const sourceId = Number(e.dataTransfer.getData('text/plain')) || draggedId
    if (sourceId != null && sourceId !== id) reorderTasks(sourceId, id)
    setDraggedId(null)
    setDragOverId(null)
  }
  const handleDragEnd = () => {
    setDraggedId(null)
    setDragOverId(null)
  }

  return (
    <div className="animate-fade-in space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex gap-0.5 bg-empire-bg-tertiary rounded-xl p-0.5 border border-empire-border">
          {tabs.map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab.toLowerCase().replace(' ', '-'))}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-all ${
                activeTab === tab.toLowerCase().replace(' ', '-')
                  ? 'bg-empire-bg-card text-empire-green border border-empire-border-green shadow-[0_0_8px_rgba(34,197,94,0.08)]'
                  : 'text-empire-text-muted hover:text-empire-text-secondary'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <button onClick={() => openModal('task')} className="btn-primary text-xs">
          <PlusIcon size={14} />
          Add Task
        </button>
      </div>

      <div className="grid grid-cols-[300px_1fr] gap-4">
        {/* Task Summary */}
        <div className="card">
          <h3 className="text-sm font-semibold text-white mb-4">Task Summary</h3>
          <TaskSummaryRing {...taskSummary} />
          <div className="mt-6 space-y-2">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-empire-green/5 border border-empire-border">
              <span className="text-xs text-empire-text-secondary">Completion Rate</span>
              <span className="text-sm font-bold text-empire-green">{taskSummary.total ? Math.round((taskSummary.completed / taskSummary.total) * 100) : 0}%</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-empire-bg-tertiary border border-empire-border">
              <span className="text-xs text-empire-text-secondary">Due Today</span>
              <span className="text-sm font-bold text-white">{dueTodayCount}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-empire-bg-tertiary border border-empire-border">
              <span className="text-xs text-empire-text-secondary">Overdue</span>
              <span className="text-sm font-bold text-empire-red">{overdueCount}</span>
            </div>
          </div>
        </div>

        {/* Task List */}
        <div className="card">
          {filteredTasks.length === 0 && (
            <div className="text-center py-10 text-sm text-empire-text-muted">No tasks in this view.</div>
          )}
          {filteredTasks.length > 1 && (
            <div className="text-[10px] text-empire-text-dim mb-1 px-0.5">Drag <GripVerticalIcon size={10} className="inline -mt-0.5" /> to reorder</div>
          )}
          <div className="space-y-0">
            {topLevelFiltered.map(task => {
              const subtasks = subtasksOf(task.id)
              return (
                <React.Fragment key={task.id}>
                  <TaskRow
                    task={task}
                    blockers={blockersOf(task)}
                    subtaskProgress={subtasks.length ? { done: subtasks.filter(s => s.status === 'completed').length, total: subtasks.length } : null}
                    draggedId={draggedId}
                    dragOverId={dragOverId}
                    onToggle={() => toggleTask(task.id)}
                    onAddSubtask={() => openModal('task', { parentId: task.id, project: task.project })}
                    onOpenComments={() => openComments('task', task.id, task.title)}
                    onEdit={() => openModal('task', task)}
                    onDelete={() => deleteTask(task.id)}
                    onDragStart={(e) => handleDragStart(e, task.id)}
                    onDragOver={(e) => handleDragOver(e, task.id)}
                    onDrop={(e) => handleDrop(e, task.id)}
                    onDragEnd={handleDragEnd}
                  />
                  {subtasks.map(sub => (
                    <TaskRow
                      key={sub.id}
                      task={sub}
                      blockers={blockersOf(sub)}
                      subtaskProgress={null}
                      indent
                      draggedId={draggedId}
                      dragOverId={dragOverId}
                      onToggle={() => toggleTask(sub.id)}
                      onOpenComments={() => openComments('task', sub.id, sub.title)}
                      onEdit={() => openModal('task', sub)}
                      onDelete={() => deleteTask(sub.id)}
                    />
                  ))}
                </React.Fragment>
              )
            })}
            {orphanSubtasks.map(sub => {
              const parent = taskList.find(t => t.id === sub.parentId)
              return (
                <TaskRow
                  key={sub.id}
                  task={sub}
                  blockers={blockersOf(sub)}
                  subtaskProgress={null}
                  partOf={parent?.title}
                  draggedId={draggedId}
                  dragOverId={dragOverId}
                  onToggle={() => toggleTask(sub.id)}
                  onOpenComments={() => openComments('task', sub.id, sub.title)}
                  onEdit={() => openModal('task', sub)}
                  onDelete={() => deleteTask(sub.id)}
                />
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

interface TaskRowProps {
  task: Task
  blockers: Task[]
  subtaskProgress: { done: number; total: number } | null
  indent?: boolean
  partOf?: string
  draggedId: number | null
  dragOverId: number | null
  onToggle: () => void
  onAddSubtask?: () => void
  onOpenComments?: () => void
  onEdit?: () => void
  onDelete?: () => void
  onDragStart?: (e: React.DragEvent) => void
  onDragOver?: (e: React.DragEvent) => void
  onDrop?: (e: React.DragEvent) => void
  onDragEnd?: () => void
}

const TaskRow: React.FC<TaskRowProps> = ({
  task, blockers, subtaskProgress, indent, partOf, draggedId, dragOverId, onToggle, onAddSubtask, onOpenComments,
  onEdit, onDelete, onDragStart, onDragOver, onDrop, onDragEnd,
}) => {
  const priorityStyle = priorityColors[task.priority] || priorityColors.low
  const isCompleted = task.status === 'completed'
  const blocked = !isCompleted && blockers.length > 0
  const draggable = !!onDragStart
  const due = getTaskDue(task)
  const recurrenceLabel = task.recurrence === 'weekly' && task.recurrenceDays && task.recurrenceDays.length > 0
    ? `Every ${task.recurrenceDays.slice().sort((a, b) => a - b).map(d => WEEKDAY_LABELS[d]).join(', ')}`
    : recurrenceLabels[task.recurrence]

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      title={blocked ? `Blocked by: ${blockers.map(b => b.title).join(', ')}` : undefined}
      className={`group flex items-center gap-2 py-3.5 border-b border-empire-border last:border-0 transition-all ${draggable ? 'cursor-grab active:cursor-grabbing' : ''} ${isCompleted ? 'opacity-60' : ''} ${
        draggedId === task.id ? 'opacity-40' : ''
      } ${dragOverId === task.id && draggedId !== task.id ? 'border-t-2 border-t-empire-green' : ''} ${indent ? 'pl-7' : ''}`}
    >
      {indent && <CornerDownRightIcon size={13} className="text-empire-text-dim flex-shrink-0 -mr-1" />}
      {draggable && (
        <span className="text-empire-text-dim opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 cursor-grab">
          <GripVerticalIcon size={14} />
        </span>
      )}
      <div
        onClick={() => {
          if (blocked) return
          onToggle()
        }}
        className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all ${
          blocked ? 'border-empire-border cursor-not-allowed opacity-50' : 'cursor-pointer'
        } ${
          isCompleted ? 'bg-empire-green border-empire-green' : blocked ? '' : 'border-empire-border hover:border-empire-green'
        }`}
      >
        {isCompleted && <CheckIcon size={12} className="text-empire-bg" />}
        {blocked && !isCompleted && <LockIcon size={10} className="text-empire-text-dim" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className={`text-[13px] font-medium truncate ${isCompleted ? 'line-through text-empire-text-muted' : 'text-white'}`}>
          {task.title}
        </div>
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <span className="flex items-center gap-1 text-[10px] text-empire-text-muted">
            {categoryIcons[task.category]}
            {task.category}
          </span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${priorityStyle.bg} ${priorityStyle.text}`}>
            {task.priority}
          </span>
          <span className="text-[10px] text-empire-text-dim">{task.project}</span>
          {task.recurrence && task.recurrence !== 'none' && (
            <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-empire-green/10 text-empire-green">
              <RepeatIcon size={10} />
              {recurrenceLabel}
            </span>
          )}
          {subtaskProgress && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-empire-bg-tertiary border border-empire-border text-empire-text-secondary">
              {subtaskProgress.done}/{subtaskProgress.total} subtasks
            </span>
          )}
          {partOf && (
            <span className="text-[10px] text-empire-text-dim italic">part of "{partOf}"</span>
          )}
          {blocked && (
            <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-empire-red/10 text-empire-red">
              <LockIcon size={10} />
              Blocked by {blockers.length}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        {onOpenComments && (
          <button
            onClick={onOpenComments}
            title="Comments"
            className="w-6 h-6 rounded-md border border-empire-border text-empire-text-dim opacity-0 group-hover:opacity-100 hover:text-empire-green hover:border-empire-border-green transition-all flex items-center justify-center cursor-pointer"
          >
            <MessageSquareIcon size={11} />
          </button>
        )}
        {onAddSubtask && (
          <button
            onClick={onAddSubtask}
            title="Add subtask"
            className="w-6 h-6 rounded-md border border-empire-border text-empire-text-dim opacity-0 group-hover:opacity-100 hover:text-empire-green hover:border-empire-border-green transition-all flex items-center justify-center cursor-pointer"
          >
            <PlusIcon size={11} />
          </button>
        )}
        {onEdit && (
          <button
            onClick={onEdit}
            title="Edit task"
            className="w-6 h-6 rounded-md border border-empire-border text-empire-text-dim opacity-0 group-hover:opacity-100 hover:text-empire-green hover:border-empire-border-green transition-all flex items-center justify-center cursor-pointer"
          >
            <PencilIcon size={11} />
          </button>
        )}
        {onDelete && (
          <button
            onClick={onDelete}
            title="Delete task"
            className="w-6 h-6 rounded-md border border-empire-border text-empire-text-dim opacity-0 group-hover:opacity-100 hover:text-empire-red hover:border-empire-red/40 transition-all flex items-center justify-center cursor-pointer"
          >
            <TrashIcon size={11} />
          </button>
        )}
        <span className={`text-[11px] flex items-center gap-1 ${due === 'Today' ? 'text-empire-amber' : 'text-empire-text-dim'}`}>
          <ClockIcon size={12} />
          {due}
        </span>
      </div>
    </div>
  )
}

export default TasksPage

import React, { useState } from 'react'
import { PlusIcon, MoreHorizontalIcon, ClockIcon, TrendingUpIcon, LayoutGridIcon, LayoutListIcon, GripVerticalIcon, MessageSquareIcon, CheckIcon, ChevronRightIcon } from '../components/Icons'
import { useAppState, Project } from '../state/AppState'

const statusStyles: Record<string, { bg: string; text: string }> = {
  active: { bg: 'bg-empire-green/15', text: 'text-empire-green' },
  'on-hold': { bg: 'bg-empire-amber/15', text: 'text-empire-amber' },
  completed: { bg: 'bg-gray-500/15', text: 'text-empire-text-muted' },
}

const statusMenuOptions: { value: string; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'on-hold', label: 'On Hold' },
  { value: 'completed', label: 'Completed' },
]

const StatusMenu: React.FC<{ status: string; onSelect: (status: string) => void }> = ({ status, onSelect }) => {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        onClick={() => setOpen(o => !o)}
        title="Change status"
        className="w-7 h-7 rounded-lg flex items-center justify-center text-empire-text-dim hover:bg-empire-bg-tertiary hover:text-white transition-all cursor-pointer"
      >
        <MoreHorizontalIcon size={16} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 z-50 bg-empire-bg-card border border-empire-border rounded-xl p-1 shadow-2xl min-w-[140px] animate-fade-in-scale">
            {statusMenuOptions.map(opt => (
              <button
                key={opt.value}
                onClick={() => { onSelect(opt.value); setOpen(false) }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[12.5px] text-left transition-all cursor-pointer ${
                  opt.value === status
                    ? 'text-white bg-empire-bg-tertiary'
                    : 'text-empire-text-secondary hover:bg-empire-bg-tertiary hover:text-white'
                }`}
              >
                {opt.label}
                {opt.value === status && <CheckIcon size={11} className="text-empire-green" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

const ProjectCard: React.FC<{
  project: Project
  draggable?: boolean
  onDragStart?: (e: React.DragEvent) => void
  onDragOver?: (e: React.DragEvent) => void
  onDrop?: (e: React.DragEvent) => void
  onDragEnd?: () => void
  isDragging?: boolean
  isDragOver?: boolean
  onSetStatus: (status: string) => void
  onOpenComments: () => void
}> = ({ project, draggable, onDragStart, onDragOver, onDrop, onDragEnd, isDragging, isDragOver, onSetStatus, onOpenComments }) => {
  const { toggleProjectChecklistItem, addProjectChecklistItem } = useAppState()
  const [showChecklist, setShowChecklist] = useState(false)
  const [newTask, setNewTask] = useState('')
  const statusStyle = statusStyles[project.status] || statusStyles.active
  const checklist = project.checklist || []
  const doneCount = checklist.filter(c => c.done).length

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const title = newTask.trim()
    if (!title) return
    addProjectChecklistItem(project.id, title)
    setNewTask('')
  }

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`card cursor-pointer hover:border-empire-border-green hover:-translate-y-0.5 hover:shadow-[0_12px_40px_rgba(0,0,0,0.3)] transition-all relative overflow-hidden group ${
        draggable ? 'cursor-grab active:cursor-grabbing' : ''
      } ${isDragging ? 'opacity-40' : ''} ${isDragOver ? 'border-t-2 border-t-empire-green' : ''}`}
    >
      <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-empire-green to-empire-cyan opacity-0 group-hover:opacity-100 transition-opacity" />

      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          {draggable && (
            <span className="text-empire-text-dim opacity-0 group-hover:opacity-100 transition-opacity">
              <GripVerticalIcon size={14} />
            </span>
          )}
          <div className="w-11 h-11 rounded-xl bg-empire-bg-tertiary border border-empire-border flex items-center justify-center text-xl">
            {project.icon}
          </div>
        </div>
        <StatusMenu status={project.status} onSelect={onSetStatus} />
      </div>

      <div className="text-[15px] font-bold text-white mb-1 flex items-center justify-between gap-2">
        <span className="truncate">{project.name}</span>
        <button
          onClick={(e) => { e.stopPropagation(); onOpenComments() }}
          title="Comments"
          className="flex-shrink-0 w-6 h-6 rounded-md border border-empire-border text-empire-text-dim opacity-0 group-hover:opacity-100 hover:text-empire-green hover:border-empire-border-green transition-all flex items-center justify-center cursor-pointer"
        >
          <MessageSquareIcon size={11} />
        </button>
      </div>
      <div className="text-xs text-empire-text-muted mb-4 leading-relaxed">{project.description}</div>

      <div className="mb-3">
        <div className="flex justify-between mb-1.5 text-xs">
          <span className="text-empire-text-muted">Progress</span>
          <span className="text-empire-green font-bold">{project.progress}%</span>
        </div>
        <div className="h-1.5 rounded-full bg-empire-bg-tertiary overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-empire-green to-empire-green-bright transition-all duration-[600ms] relative"
            style={{ width: `${project.progress}%` }}
          >
            <div className="absolute top-0 right-0 bottom-0 w-5 bg-gradient-to-r from-transparent to-white/30" />
          </div>
        </div>
      </div>

      <div className="mb-3" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => setShowChecklist(s => !s)}
          className="flex items-center gap-1.5 text-[11px] text-empire-text-dim hover:text-empire-text-secondary transition-all cursor-pointer"
        >
          <ChevronRightIcon size={10} className={`transition-transform ${showChecklist ? 'rotate-90' : ''}`} />
          {checklist.length === 0 ? 'Add tasks' : `${doneCount}/${checklist.length} tasks done`}
        </button>
        {showChecklist && (
          <div className="mt-2 space-y-1">
            {checklist.length > 0 && (
              <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                {checklist.map(item => (
                  <label key={item.id} className="flex items-center gap-2 text-xs text-empire-text-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => toggleProjectChecklistItem(project.id, item.id)}
                      className="accent-empire-green flex-shrink-0"
                    />
                    <span className={`flex-1 truncate ${item.done ? 'line-through text-empire-text-dim' : ''}`}>{item.title}</span>
                  </label>
                ))}
              </div>
            )}
            <form onSubmit={handleAddTask} className="flex items-center gap-1.5 pt-0.5">
              <input
                value={newTask}
                onChange={e => setNewTask(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                placeholder="Add a task..."
                className="flex-1 h-6 bg-empire-bg-tertiary border border-empire-border rounded-md px-2 text-[11px] text-white outline-none focus:border-empire-border-green transition-all"
              />
              <button type="submit" title="Add task" className="w-6 h-6 flex-shrink-0 rounded-md border border-empire-border text-empire-text-dim hover:text-empire-green hover:border-empire-border-green transition-all flex items-center justify-center cursor-pointer">
                <PlusIcon size={11} />
              </button>
            </form>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1 text-[11px] text-empire-text-dim">
          <ClockIcon size={12} />
          {project.deadline}
        </div>
        <div className="flex items-center">
          {project.team.map((member, i) => (
            <div
              key={i}
              className="w-6.5 h-6.5 rounded-full border-2 border-empire-bg-card flex items-center justify-center text-[10px] font-bold text-white -ml-2 first:ml-0"
              style={{ backgroundColor: ['#22c55e', '#3b82f6', '#a855f7', '#f59e0b'][i % 4] }}
            >
              {member}
            </div>
          ))}
        </div>
        <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${statusStyle.bg} ${statusStyle.text}`}>
          {project.status}
        </span>
      </div>
    </div>
  )
}

const kanbanColumns: { status: string; label: string }[] = [
  { status: 'active', label: 'Active' },
  { status: 'on-hold', label: 'On Hold' },
  { status: 'completed', label: 'Completed' },
]

const ProjectsPage: React.FC = () => {
  const { projects, openModal, setProjectStatus, moveProject, openComments } = useAppState()
  const [activeFilter, setActiveFilter] = useState('active')
  const [view, setView] = useState<'grid' | 'kanban'>('grid')
  const [draggedId, setDraggedId] = useState<number | null>(null)
  const [dragOverId, setDragOverId] = useState<number | null>(null)
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null)
  const filters = ['All Projects', 'Active', 'Completed', 'Archived']

  const projectOverview = {
    active: projects.filter(p => p.status === 'active').length,
    onHold: projects.filter(p => p.status === 'on-hold').length,
    completed: projects.filter(p => p.status === 'completed').length,
  }
  const overallProgress = projects.length ? Math.round(projects.reduce((sum, p) => sum + p.progress, 0) / projects.length) : 0

  const filteredProjects = projects.filter(p => {
    if (activeFilter === 'all-projects') return true
    if (activeFilter === 'archived') return false
    if (activeFilter === 'active') return p.status === 'active' || p.status === 'on-hold'
    if (activeFilter === 'completed') return p.status === 'completed'
    return true
  })

  const handleCardDragStart = (e: React.DragEvent, id: number) => {
    setDraggedId(id)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(id))
  }
  const handleCardDragOver = (e: React.DragEvent, id: number) => {
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = 'move'
    if (id !== dragOverId) setDragOverId(id)
  }
  const handleCardDrop = (e: React.DragEvent, status: string, targetId: number) => {
    e.preventDefault()
    e.stopPropagation()
    const sourceId = Number(e.dataTransfer.getData('text/plain')) || draggedId
    if (sourceId != null && sourceId !== targetId) moveProject(sourceId, status, targetId)
    setDraggedId(null)
    setDragOverId(null)
    setDragOverColumn(null)
  }
  const handleColumnDragOver = (e: React.DragEvent, status: string) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (status !== dragOverColumn) setDragOverColumn(status)
  }
  const handleColumnDrop = (e: React.DragEvent, status: string) => {
    e.preventDefault()
    const sourceId = Number(e.dataTransfer.getData('text/plain')) || draggedId
    if (sourceId != null) moveProject(sourceId, status, null)
    setDraggedId(null)
    setDragOverId(null)
    setDragOverColumn(null)
  }
  const handleDragEnd = () => {
    setDraggedId(null)
    setDragOverId(null)
    setDragOverColumn(null)
  }

  return (
    <div className="animate-fade-in space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        {view === 'grid' ? (
          <div className="flex gap-0.5 bg-empire-bg-tertiary rounded-xl p-0.5 border border-empire-border">
            {filters.map(filter => (
              <button
                key={filter}
                onClick={() => setActiveFilter(filter.toLowerCase().replace(' ', '-'))}
                className={`px-4 py-2 rounded-lg text-xs font-medium transition-all ${
                  activeFilter === filter.toLowerCase().replace(' ', '-')
                    ? 'bg-empire-bg-card text-empire-green border border-empire-border-green shadow-[0_0_8px_rgba(34,197,94,0.08)]'
                    : 'text-empire-text-muted hover:text-empire-text-secondary'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        ) : (
          <div className="text-xs text-empire-text-muted">Drag cards between columns to update status, or reorder within a column.</div>
        )}
        <div className="flex items-center gap-2">
          <div className="flex gap-0.5 bg-empire-bg-tertiary rounded-xl p-0.5 border border-empire-border">
            <button
              onClick={() => setView('grid')}
              title="Grid view"
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                view === 'grid'
                  ? 'bg-empire-bg-card text-empire-green border border-empire-border-green shadow-[0_0_8px_rgba(34,197,94,0.08)]'
                  : 'text-empire-text-muted hover:text-empire-text-secondary'
              }`}
            >
              <LayoutListIcon size={14} />
            </button>
            <button
              onClick={() => setView('kanban')}
              title="Kanban view"
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                view === 'kanban'
                  ? 'bg-empire-bg-card text-empire-green border border-empire-border-green shadow-[0_0_8px_rgba(34,197,94,0.08)]'
                  : 'text-empire-text-muted hover:text-empire-text-secondary'
              }`}
            >
              <LayoutGridIcon size={14} />
            </button>
          </div>
          <button onClick={() => openModal('project')} className="btn-primary text-xs">
            <PlusIcon size={14} />
            New Project
          </button>
        </div>
      </div>

      {/* Project Overview */}
      <div className="grid grid-cols-4 gap-4">
        <div className="metric-card">
          <div className="text-xs text-empire-text-muted font-medium mb-2">Active</div>
          <div className="text-[28px] font-extrabold text-white leading-none font-mono">{projectOverview.active}</div>
        </div>
        <div className="metric-card">
          <div className="text-xs text-empire-text-muted font-medium mb-2">On Hold</div>
          <div className="text-[28px] font-extrabold text-empire-amber leading-none font-mono">{projectOverview.onHold}</div>
        </div>
        <div className="metric-card">
          <div className="text-xs text-empire-text-muted font-medium mb-2">Completed</div>
          <div className="text-[28px] font-extrabold text-empire-text-muted leading-none font-mono">{projectOverview.completed}</div>
        </div>
        <div className="metric-card">
          <div className="text-xs text-empire-text-muted font-medium mb-2">Overall Progress</div>
          <div className="text-[28px] font-extrabold text-empire-green leading-none font-mono">{overallProgress}%</div>
          <div className="text-xs text-empire-text-muted mt-1">Avg across all projects</div>
        </div>
      </div>

      {/* Projects Grid / Kanban */}
      {view === 'grid' ? (
        filteredProjects.length === 0 ? (
          <div className="card text-center py-10 text-sm text-empire-text-muted">No projects in this view.</div>
        ) : (
          <div className="grid grid-cols-3 gap-4">
            {filteredProjects.map(project => (
              <ProjectCard
                key={project.id}
                project={project}
                onSetStatus={(status) => setProjectStatus(project.id, status)}
                onOpenComments={() => openComments('project', project.id, project.name)}
              />
            ))}
          </div>
        )
      ) : (
        <div className="grid grid-cols-3 gap-4 items-start">
          {kanbanColumns.map(col => {
            const colProjects = projects.filter(p => p.status === col.status)
            return (
              <div
                key={col.status}
                onDragOver={(e) => handleColumnDragOver(e, col.status)}
                onDrop={(e) => handleColumnDrop(e, col.status)}
                className={`rounded-2xl border p-3 min-h-[160px] transition-all ${
                  dragOverColumn === col.status ? 'border-empire-border-green bg-empire-green/[0.03]' : 'border-empire-border bg-empire-bg-secondary/40'
                }`}
              >
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${statusStyles[col.status]?.text.replace('text-', 'bg-') || 'bg-empire-green'}`} />
                    <span className="text-xs font-bold text-white uppercase tracking-wide">{col.label}</span>
                  </div>
                  <span className="text-[11px] text-empire-text-muted bg-empire-bg-tertiary px-2 py-0.5 rounded-full">{colProjects.length}</span>
                </div>
                <div className="space-y-3">
                  {colProjects.length === 0 && (
                    <div className="text-center py-8 text-[11px] text-empire-text-dim border border-dashed border-empire-border rounded-xl">
                      Drop a project here
                    </div>
                  )}
                  {colProjects.map(project => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      draggable
                      isDragging={draggedId === project.id}
                      isDragOver={dragOverId === project.id && draggedId !== project.id}
                      onDragStart={(e) => handleCardDragStart(e, project.id)}
                      onDragOver={(e) => handleCardDragOver(e, project.id)}
                      onDrop={(e) => handleCardDrop(e, col.status, project.id)}
                      onDragEnd={handleDragEnd}
                      onSetStatus={(status) => setProjectStatus(project.id, status)}
                      onOpenComments={() => openComments('project', project.id, project.name)}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default ProjectsPage

import React, { useState } from 'react'
import { PlusIcon, ZapIcon, MailIcon, VideoIcon, CalendarIcon, TrendingUpIcon, CheckSquareIcon, FolderIcon, BellIcon, PlayIcon, PauseIcon } from '../components/Icons'
import { automationWorkflow } from '../data/mockData'
import { useAppState } from '../state/AppState'
import { isBackendConfigured, runAutomation } from '../lib/backend'

// Maps the demo automations' display names to the machine-readable
// trigger_event keys seeded in the Supabase `automations` table (see
// supabase/migrations/0001_init.sql), so "Run now" can fire the real
// automations-run Edge Function against them.
const triggerEventFor: Record<string, string> = {
  'Email → Task': 'email.important',
  'Content → Social': 'content.published',
  'Calendar → Reminder': 'calendar.upcoming_meeting',
  'Revenue Alert': 'revenue.threshold',
}

const automationIcons: Record<string, React.ReactNode> = {
  'Email → Task': <MailIcon size={18} />,
  'Content → Social': <VideoIcon size={18} />,
  'Calendar → Reminder': <CalendarIcon size={18} />,
  'Revenue Alert': <TrendingUpIcon size={18} />,
}

const workflowIcons: Record<string, React.ReactNode> = {
  mail: <MailIcon size={16} />,
  filter: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>,
  'check-square': <CheckSquareIcon size={16} />,
  folder: <FolderIcon size={16} />,
  bell: <BellIcon size={16} />,
}

const AutomationsPage: React.FC = () => {
  const { automations: automationList, toggleAutomation, openModal, showToast } = useAppState()
  const [runningId, setRunningId] = useState<number | null>(null)

  const handleRunNow = async (auto: typeof automationList[number]) => {
    const event = triggerEventFor[auto.name]
    if (!isBackendConfigured) {
      showToast('Connect Supabase to actually run automations — see .env.example')
      return
    }
    if (!event) {
      showToast(`"${auto.name}" doesn't have a matching backend trigger yet — pick one of the four defaults, or wire a new trigger_event in Supabase.`)
      return
    }
    setRunningId(auto.id)
    try {
      const result = await runAutomation(event, { title: `Test run: ${auto.name}`, project: 'Empire HQ' })
      showToast(`Ran "${auto.name}" — ${(result as any).ran ?? 0} action(s) executed`)
    } catch (e) {
      showToast(`Run failed: ${e instanceof Error ? e.message : 'unknown error'}`)
    } finally {
      setRunningId(null)
    }
  }

  return (
    <div className="animate-fade-in space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Automations</h2>
          <p className="text-sm text-empire-text-muted mt-0.5">Make Empire HQ work while you work.</p>
        </div>
        <button onClick={() => openModal('automation')} className="btn-primary text-xs">
          <PlusIcon size={14} />
          New Automation
        </button>
      </div>

      {/* Automation Cards */}
      <div className="grid grid-cols-2 gap-4">
        {automationList.map(auto => (
          <div key={auto.id} className="card hover:border-empire-border-green transition-all">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-empire-green/10 border border-empire-border-green flex items-center justify-center text-empire-green">
                  {automationIcons[auto.name] || <ZapIcon size={18} />}
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">{auto.name}</div>
                  <div className="text-xs text-empire-text-muted">{auto.status === 'active' ? 'Active' : 'Inactive'}</div>
                </div>
              </div>
              <button
                onClick={() => toggleAutomation(auto.id)}
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                  auto.status === 'active'
                    ? 'bg-empire-green/15 text-empire-green hover:bg-empire-green/25'
                    : 'bg-empire-bg-tertiary text-empire-text-dim hover:text-white'
                }`}
              >
                {auto.status === 'active' ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
              </button>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs text-empire-text-secondary">
                <div className="w-1.5 h-1.5 rounded-full bg-empire-amber" />
                <span>Trigger: {auto.trigger}</span>
              </div>
              <div className="flex items-center justify-center py-1">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-empire-text-dim">
                  <path d="M12 5v14M5 12l7 7 7-7"/>
                </svg>
              </div>
              <div className="flex items-center gap-2 text-xs text-empire-text-secondary">
                <div className="w-1.5 h-1.5 rounded-full bg-empire-green" />
                <span>Action: {auto.action}</span>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${auto.status === 'active' ? 'bg-empire-green animate-pulse' : 'bg-empire-text-dim'}`} />
                <span className={`text-xs font-medium ${auto.status === 'active' ? 'text-empire-green' : 'text-empire-text-muted'}`}>
                  {auto.status === 'active' ? 'Running' : 'Paused'}
                </span>
              </div>
              <button
                onClick={() => handleRunNow(auto)}
                disabled={runningId === auto.id}
                className="px-2.5 py-1 rounded-lg bg-empire-bg-tertiary border border-empire-border text-empire-text-secondary text-[11px] font-medium hover:border-empire-border-green hover:text-white transition-all disabled:opacity-50 cursor-pointer"
              >
                {runningId === auto.id ? 'Running…' : 'Run now'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Workflow Builder */}
      <div className="card">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-sm font-semibold text-white">Workflow Builder</h3>
            <p className="text-xs text-empire-text-muted mt-0.5">Visual automation designer</p>
          </div>
          <button onClick={() => openModal('automation')} className="btn-primary text-xs">
            <PlusIcon size={14} />
            Build Workflow
          </button>
        </div>

        <div className="flex flex-col items-center gap-0">
          {automationWorkflow.map((node, i) => (
            <React.Fragment key={i}>
              <div className={`relative w-full max-w-md p-4 rounded-xl border transition-all hover:scale-[1.02] cursor-pointer ${
                node.type === 'trigger'
                  ? 'bg-empire-amber/5 border-empire-amber/30'
                  : node.type === 'condition'
                  ? 'bg-blue-500/5 border-blue-500/30'
                  : 'bg-empire-green/5 border-empire-border-green'
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    node.type === 'trigger'
                      ? 'bg-empire-amber/15 text-empire-amber'
                      : node.type === 'condition'
                      ? 'bg-blue-500/15 text-blue-400'
                      : 'bg-empire-green/15 text-empire-green'
                  }`}>
                    {workflowIcons[node.icon] || <ZapIcon size={16} />}
                  </div>
                  <div>
                    <div className={`text-[10px] font-bold uppercase tracking-wider ${
                      node.type === 'trigger'
                        ? 'text-empire-amber'
                        : node.type === 'condition'
                        ? 'text-blue-400'
                        : 'text-empire-green'
                    }`}>
                      {node.type}
                    </div>
                    <div className="text-sm font-medium text-white">{node.label}</div>
                  </div>
                </div>
              </div>
              {i < automationWorkflow.length - 1 && (
                <div className="flex flex-col items-center py-2">
                  <div className="w-0.5 h-6 bg-gradient-to-b from-empire-border-green to-empire-green/50" />
                  <div className="w-2 h-2 rounded-full bg-empire-green shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
                  <div className="w-0.5 h-6 bg-gradient-to-b from-empire-green/50 to-empire-border-green" />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  )
}

export default AutomationsPage

import React, { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { VideoIcon, PlayIcon, EyeIcon, HeartIcon, UploadIcon, PlusIcon, TrendingUpIcon } from '../components/Icons'
import { contentCalendar } from '../data/mockData'
import { useAppState } from '../state/AppState'

const platformColors: Record<string, { bg: string; text: string }> = {
  youtube: { bg: 'bg-red-500/20', text: 'text-red-300' },
  instagram: { bg: 'bg-purple-500/20', text: 'text-purple-300' },
  tiktok: { bg: 'bg-cyan-500/20', text: 'text-cyan-300' },
  facebook: { bg: 'bg-blue-500/20', text: 'text-blue-300' },
}

const statusStyles: Record<string, { bg: string; text: string }> = {
  published: { bg: 'bg-empire-green/15', text: 'text-empire-green' },
  scheduled: { bg: 'bg-blue-500/15', text: 'text-blue-400' },
  draft: { bg: 'bg-gray-500/15', text: 'text-empire-text-muted' },
}

const getCategory = (item: { status: string }) => (item.status === 'draft' ? 'ideas' : 'videos')

const ContentPage: React.FC = () => {
  const navigate = useNavigate()
  const { contentItems, addContentItem, openModal } = useAppState()
  const [activeTab, setActiveTab] = useState('all-content')
  const [activeDay, setActiveDay] = useState('Wed')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const tabs = ['All Content', 'Videos', 'Images', 'Documents', 'Ideas']

  const filteredItems = activeTab === 'all-content'
    ? contentItems
    : contentItems.filter(item => getCategory(item) === activeTab)

  const publishedCount = contentItems.filter(c => c.status === 'published').length
  const scheduledCount = contentItems.filter(c => c.status === 'scheduled').length
  const draftCount = contentItems.filter(c => c.status === 'draft').length

  const contentMetricsLive = [
    { label: 'Total Content', value: String(contentItems.length) },
    { label: 'Published', value: String(publishedCount) },
    { label: 'Scheduled', value: String(scheduledCount) },
    { label: 'Drafts', value: String(draftCount) },
  ]

  const handleUploadClick = () => fileInputRef.current?.click()
  const handleFileChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      addContentItem({ title: file.name.replace(/\.[^/.]+$/, ''), platform: 'youtube', status: 'draft' })
    }
    e.target.value = ''
  }

  return (
    <div className="animate-fade-in space-y-5">
      <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileChosen} />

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
        <div className="flex gap-2">
          <button onClick={handleUploadClick} className="btn-ghost text-xs">
            <UploadIcon size={14} />
            Upload
          </button>
          <button onClick={() => openModal('content')} className="btn-primary text-xs">
            <PlusIcon size={14} />
            New Content
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-4 gap-4">
        {contentMetricsLive.map((metric, i) => (
          <div key={i} className="metric-card">
            <div className="text-xs text-empire-text-muted font-medium mb-2">{metric.label}</div>
            <div className="text-[28px] font-extrabold text-white leading-none font-mono">{metric.value}</div>
          </div>
        ))}
      </div>

      {/* Content Grid */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-white">Recent Content</h3>
          <div className="flex items-center gap-2">
            <span className="text-xs text-empire-text-muted">All Platforms</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-empire-text-muted"><path d="m6 9 6 6 6-6"/></svg>
          </div>
        </div>
        {filteredItems.length === 0 ? (
          <div className="card text-center py-10 text-sm text-empire-text-muted">
            No content in this category yet.
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-4">
            {filteredItems.map(item => {
              const platformStyle = platformColors[item.platform] || platformColors.youtube
              const statusStyle = statusStyles[item.status] || statusStyles.draft
              return (
                <div key={item.id} className="card p-0 overflow-hidden cursor-pointer hover:border-empire-border-green hover:-translate-y-0.5 hover:shadow-[0_12px_40px_rgba(0,0,0,0.3),0_0_20px_rgba(34,197,94,0.06)] transition-all">
                  <div className="w-full h-40 bg-gradient-to-br from-empire-bg-tertiary to-empire-bg-secondary flex items-center justify-center relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/60" />
                    <VideoIcon size={40} className="text-empire-text-dim relative z-10" />
                    <span className={`absolute top-2.5 left-2.5 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider z-20 ${platformStyle.bg} ${platformStyle.text}`}>
                      {item.platform}
                    </span>
                    {item.duration !== '—' && (
                      <span className="absolute bottom-2.5 right-2.5 px-1.5 py-0.5 rounded bg-black/60 text-[10px] text-white font-medium z-20">
                        {item.duration}
                      </span>
                    )}
                  </div>
                  <div className="p-3.5">
                    <div className="text-sm font-semibold text-white mb-2 truncate">{item.title}</div>
                    <div className="flex items-center gap-4">
                      <span className="flex items-center gap-1 text-xs text-empire-text-muted">
                        <EyeIcon size={14} /> {item.views}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-empire-text-muted">
                        <TrendingUpIcon size={14} /> {item.engagement}
                      </span>
                    </div>
                    <span className={`inline-flex items-center gap-1 mt-2.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusStyle.bg} ${statusStyle.text}`}>
                      {item.status}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Content Calendar */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-white">Content Calendar</h3>
          <span onClick={() => navigate('/calendar')} className="text-xs text-empire-green font-medium cursor-pointer hover:text-empire-green-bright transition-colors">View Calendar</span>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {contentCalendar.map((day, i) => (
            <div
              key={i}
              onClick={() => setActiveDay(day.day)}
              className={`min-w-[80px] p-2.5 rounded-xl text-center cursor-pointer transition-all ${
                activeDay === day.day
                  ? 'bg-empire-green/10 border border-empire-green'
                  : 'bg-empire-bg-tertiary border border-empire-border hover:border-empire-border-green'
              }`}
            >
              <div className="text-[10px] text-empire-text-muted uppercase tracking-wider">{day.day}</div>
              <div className="text-lg font-bold text-white my-1">{day.date}</div>
              {activeDay === day.day && <div className="w-1.5 h-1.5 rounded-full bg-empire-green mx-auto" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default ContentPage

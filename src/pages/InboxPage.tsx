import React, { useState, useEffect } from 'react'
import { MailIcon, StarIcon, ReplyIcon, ForwardIcon, ArchiveIcon, TrashIcon, SparklesIcon, CheckSquareIcon, FilterIcon } from '../components/Icons'
import { emailFilterDefs } from '../data/mockData'
import { useAppState } from '../state/AppState'

const InboxPage: React.FC = () => {
  const { emails, toggleEmailStar, archiveEmail, deleteEmail, openModal, addTask, showToast } = useAppState()
  const [selectedEmail, setSelectedEmail] = useState(emails[0])
  const [activeFilter, setActiveFilter] = useState('all')
  const [activeTab, setActiveTab] = useState('all')

  const tabs = ['All', 'Important', 'Unread', 'Starred', 'Sent']

  const emailFilters = emailFilterDefs.map(f => ({
    ...f,
    count: f.id === 'needs-reply' ? emails.filter(e => e.unread).length : emails.filter(e => e.category === f.id).length,
  }))

  useEffect(() => {
    const stillExists = emails.find(e => e.id === selectedEmail?.id)
    if (stillExists) {
      // keep selection in sync so new thread replies show up live
      if (stillExists !== selectedEmail) setSelectedEmail(stillExists)
    } else if (emails.length) {
      setSelectedEmail(emails[0])
    }
  }, [emails]) // eslint-disable-line react-hooks/exhaustive-deps

  const filteredEmails = emails.filter(email => {
    if (activeTab === 'unread' && !email.unread) return false
    if (activeTab === 'starred' && !email.starred) return false
    if (activeTab === 'important' && !email.important) return false
    if (activeTab === 'sent') return false
    if (['needs-reply', 'clients', 'collaborators', 'updates', 'promotions', 'social'].includes(activeFilter)) {
      if (activeFilter === 'needs-reply') return email.unread
      return email.category === activeFilter
    }
    return true
  })

  const aiReplies = [
    'Thanks so much for reaching out — I\u2019ll get back to you with details by end of day.',
    'Appreciate the update! Looping in the team and will follow up shortly.',
    'Got it, thank you \u2014 I\u2019ll take a look and reply with next steps soon.',
  ]

  return (
    <div className="animate-fade-in h-[calc(100vh-112px)]">
      <div className="grid grid-cols-[240px_1fr_380px] gap-4 h-full">
        {/* Sidebar Filters */}
        <div className="flex flex-col gap-3">
          <button onClick={() => openModal('email')} className="btn-primary w-full justify-center">
            <MailIcon size={16} />
            Compose
          </button>

          <div className="card p-3">
            <div className="text-[11px] font-bold text-empire-text-muted uppercase tracking-wider mb-2 px-1">Smart Filters</div>
            {emailFilters.map(filter => (
              <div
                key={filter.id}
                onClick={() => setActiveFilter(prev => prev === filter.id ? 'all' : filter.id)}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer text-[13px] transition-all ${
                  activeFilter === filter.id
                    ? 'bg-empire-green/10 text-empire-green font-semibold'
                    : 'text-empire-text-secondary hover:bg-empire-bg-tertiary hover:text-white'
                }`}
              >
                <span>{filter.label}</span>
                <span className={`text-[11px] px-1.5 py-0.5 rounded-full font-semibold ${
                  activeFilter === filter.id ? 'bg-empire-green text-empire-bg' : 'bg-empire-bg-tertiary text-empire-text-muted'
                }`}>
                  {filter.count}
                </span>
              </div>
            ))}
          </div>

          <div className="card p-3">
            <div className="text-[11px] font-bold text-empire-text-muted uppercase tracking-wider mb-2 px-1">Integrations</div>
            <div className="flex items-center gap-2 px-2.5 py-2 text-[13px] text-empire-text-secondary">
              <div className="w-2 h-2 rounded-full bg-empire-green" />
              Gmail
              <span className="ml-auto text-[11px] text-empire-text-muted">{emails.length}</span>
            </div>
          </div>
        </div>

        {/* Email List */}
        <div className="card flex flex-col overflow-hidden p-0">
          <div className="px-4 py-3 border-b border-empire-border flex items-center justify-between">
            <div className="flex gap-0.5 bg-empire-bg-tertiary rounded-xl p-0.5 border border-empire-border">
              {tabs.map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab.toLowerCase())}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    activeTab === tab.toLowerCase()
                      ? 'bg-empire-bg-card text-empire-green border border-empire-border-green shadow-[0_0_8px_rgba(34,197,94,0.08)]'
                      : 'text-empire-text-muted hover:text-empire-text-secondary'
                  }`}
                >
                  {tab}
                  {tab === 'Unread' && <span className="ml-1 text-empire-green">{emails.filter(e => e.unread).length}</span>}
                </button>
              ))}
            </div>
            <span className="text-xs text-empire-text-muted">{filteredEmails.length} messages</span>
          </div>

          <div className="flex-1 overflow-y-auto">
            {filteredEmails.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center px-6">
                <MailIcon size={28} className="text-empire-text-dim mb-2" />
                <p className="text-sm text-empire-text-muted">No emails in this view.</p>
              </div>
            )}
            {filteredEmails.map(email => (
              <div
                key={email.id}
                onClick={() => setSelectedEmail(email)}
                className={`flex gap-3 px-4 py-3.5 border-b border-empire-border cursor-pointer transition-all relative ${
                  selectedEmail.id === email.id
                    ? 'bg-empire-green/[0.06] border-l-[3px] border-l-empire-green'
                    : 'hover:bg-empire-bg-tertiary border-l-[3px] border-l-transparent'
                } ${email.unread ? '' : 'opacity-80'}`}
              >
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-bold text-white flex-shrink-0"
                  style={{ backgroundColor: email.avatarColor }}
                >
                  {email.avatar}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className={`text-[13px] ${email.unread ? 'font-bold text-white' : 'font-medium text-empire-text-secondary'}`}>
                      {email.sender}
                    </span>
                    <span className="text-[11px] text-empire-text-dim flex-shrink-0">{email.time}</span>
                  </div>
                  <div className={`text-[13px] truncate ${email.unread ? 'font-semibold text-white' : 'font-medium text-white'}`}>
                    {email.subject}
                  </div>
                  <div className="text-xs text-empire-text-muted truncate">{email.preview}</div>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); toggleEmailStar(email.id) }}
                  className={`flex-shrink-0 self-start mt-0.5 ${email.starred ? 'text-empire-amber' : 'text-empire-text-dim hover:text-white'}`}
                >
                  <StarIcon size={14} className={email.starred ? 'fill-current' : ''} />
                </button>
                {email.unread && <div className="w-1.5 h-1.5 rounded-full bg-empire-green flex-shrink-0 mt-1" />}
              </div>
            ))}
          </div>
        </div>

        {/* Email Reader */}
        <div className="card flex flex-col overflow-hidden p-0">
          {selectedEmail ? (
            <>
              <div className="px-4 py-4 border-b border-empire-border">
                <div className="flex gap-1.5 mb-3 flex-wrap">
                  <button
                    onClick={() => openModal('email', { to: selectedEmail.sender, subject: `Re: ${selectedEmail.subject}`, inReplyTo: selectedEmail.id, originalSender: selectedEmail.sender, originalBody: selectedEmail.preview })}
                    className="px-2.5 py-1 rounded-lg bg-empire-bg-tertiary border border-empire-border text-empire-text-secondary text-[11px] font-medium hover:border-empire-border-green hover:text-white transition-all flex items-center gap-1"
                  >
                    <ReplyIcon size={12} /> Reply
                  </button>
                  <button
                    onClick={() => openModal('email', { subject: `Fwd: ${selectedEmail.subject}` })}
                    className="px-2.5 py-1 rounded-lg bg-empire-bg-tertiary border border-empire-border text-empire-text-secondary text-[11px] font-medium hover:border-empire-border-green hover:text-white transition-all flex items-center gap-1"
                  >
                    <ForwardIcon size={12} /> Forward
                  </button>
                  <button
                    onClick={() => archiveEmail(selectedEmail.id)}
                    className="px-2.5 py-1 rounded-lg bg-empire-bg-tertiary border border-empire-border text-empire-text-secondary text-[11px] font-medium hover:border-empire-border-green hover:text-white transition-all flex items-center gap-1"
                  >
                    <ArchiveIcon size={12} /> Archive
                  </button>
                  <button
                    onClick={() => deleteEmail(selectedEmail.id)}
                    className="px-2.5 py-1 rounded-lg bg-empire-bg-tertiary border border-empire-border text-empire-text-secondary text-[11px] font-medium hover:border-empire-border-green hover:text-white transition-all flex items-center gap-1"
                  >
                    <TrashIcon size={12} /> Delete
                  </button>
                  <button
                    onClick={() => showToast(`Empire AI drafted a reply: "${aiReplies[Math.floor(Math.random() * aiReplies.length)]}"`)}
                    className="px-2.5 py-1 rounded-lg bg-empire-green/10 border border-empire-border-green text-empire-green text-[11px] font-medium hover:bg-empire-green/20 transition-all flex items-center gap-1"
                  >
                    <SparklesIcon size={12} /> AI Reply
                  </button>
                </div>

                <div className="text-base font-bold text-white mb-2.5">{selectedEmail.subject}</div>
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-[15px] font-bold text-white flex-shrink-0"
                    style={{ backgroundColor: selectedEmail.avatarColor }}
                  >
                    {selectedEmail.avatar}
                  </div>
                  <div className="flex-1">
                    <div className="text-[13px] font-semibold text-white">{selectedEmail.sender}</div>
                    <div className="text-[11px] text-empire-text-muted">to alex@empirehq.com</div>
                  </div>
                  <div className="text-[11px] text-empire-text-dim">{selectedEmail.time}</div>
                </div>
              </div>

              <div className="flex-1 px-4 py-4 overflow-y-auto space-y-3">
                {selectedEmail.thread.map(msg => {
                  const isMe = msg.from === 'me'
                  return (
                    <div key={msg.id} className={`flex gap-2.5 ${isMe ? 'flex-row-reverse' : ''}`}>
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white flex-shrink-0"
                        style={{ backgroundColor: isMe ? '#22c55e' : selectedEmail.avatarColor }}
                      >
                        {isMe ? 'AE' : selectedEmail.avatar}
                      </div>
                      <div className={`max-w-[85%] rounded-xl px-3.5 py-3 text-[13px] leading-6 whitespace-pre-line ${
                        isMe
                          ? 'bg-empire-green/10 border border-empire-border-green text-white rounded-tr-sm'
                          : 'bg-empire-bg-tertiary border border-empire-border text-empire-text-secondary rounded-tl-sm'
                      }`}>
                        <div className={`flex items-center gap-2 mb-1 text-[11px] font-semibold ${isMe ? 'justify-end text-empire-green' : 'text-white'}`}>
                          {isMe ? 'You' : msg.sender}
                          <span className="font-normal text-empire-text-dim">{msg.time}</span>
                        </div>
                        {msg.body}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="px-4 py-3 border-t border-empire-border">
                <button
                  onClick={() => addTask({ title: `Follow up: ${selectedEmail.subject}`, category: 'Email', priority: 'medium', due: 'Today', project: 'Inbox' })}
                  className="btn-secondary w-full justify-center text-xs"
                >
                  <CheckSquareIcon size={14} />
                  Create Task from Email
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-empire-text-muted text-sm">Select an email</div>
          )}
        </div>
      </div>
    </div>
  )
}

export default InboxPage

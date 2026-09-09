import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import DOMPurify from 'dompurify'
import { MailIcon, StarIcon, ReplyIcon, ForwardIcon, ArchiveIcon, TrashIcon, SparklesIcon, CheckSquareIcon, FilterIcon } from '../components/Icons'
import { emailFilterDefs } from '../data/mockData'
import { useAppState, EmailT } from '../state/AppState'
import { fetchGmailMessages, fetchGmailMessageBody, GmailMessage } from '../lib/backend'

// Small stable string hash so a Gmail message id (a hex string) maps to the
// same numeric id every time we refetch — the UI's star/archive/delete
// handlers key off numeric ids.
const hashId = (input: string): number => {
  let hash = 0
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0
  }
  return Math.abs(hash) || 1
}

const avatarColors = ['#22c55e', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#ef4444']

// Gmail's "From" header looks like `Jane Doe <jane@example.com>` or just an
// address — pull out a display name and initials for the avatar.
const parseSender = (from: string) => {
  const match = from.match(/^(.*?)\s*<(.+)>$/)
  const name = (match ? match[1] : from).replace(/"/g, '').trim()
  const email = match ? match[2] : from
  const display = name || email
  const initials = display.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || 'M'
  return { display, initials }
}

const mapGmailMessage = (msg: GmailMessage): EmailT => {
  const { display, initials } = parseSender(msg.from)
  const id = hashId(msg.id)
  let time = msg.date
  const parsed = new Date(msg.date)
  if (!isNaN(parsed.getTime())) time = parsed.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  return {
    id,
    gmailId: msg.id,
    sender: display,
    avatar: initials,
    avatarColor: avatarColors[hashId(display) % avatarColors.length],
    subject: msg.subject || '(no subject)',
    preview: msg.snippet,
    time,
    unread: msg.unread,
    starred: false,
    important: false,
    // Gmail's own categories/labels don't map 1:1 onto these demo
    // categories, so everything defaults to "updates" for now.
    category: 'updates',
    thread: [
      { id, from: 'them', sender: display, body: msg.snippet, time },
    ],
  }
}

const InboxPage: React.FC = () => {
  const { emails, toggleEmailStar, archiveEmail, deleteEmail, openModal, addTask, showToast, setEmails, backendConfigured } = useAppState()
  const navigate = useNavigate()
  const [selectedEmail, setSelectedEmail] = useState(emails[0])
  const [activeFilter, setActiveFilter] = useState('all')
  const [activeTab, setActiveTab] = useState('all')
  const [gmailConnected, setGmailConnected] = useState(false)
  const [loadingEmails, setLoadingEmails] = useState(false)
  const [fullBodyHtml, setFullBodyHtml] = useState<string | null>(null)
  const [loadingBody, setLoadingBody] = useState(false)

  // Note: archive/delete/star below remain local-only UI actions — this is
  // a read-only Gmail integration (gmail.readonly scope), so none of those
  // actions call back to Gmail's API.
  useEffect(() => {
    if (!backendConfigured) return
    setLoadingEmails(true)
    fetchGmailMessages()
      .then(({ messages }) => {
        setGmailConnected(true)
        setEmails(messages.map(mapGmailMessage))
      })
      .catch(() => {
        // Covers both "no Gmail account connected yet" and any transient
        // fetch failure — either way we fall back to the empty/connect state
        // rather than surfacing a hard error.
        setGmailConnected(false)
      })
      .finally(() => setLoadingEmails(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendConfigured])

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

  // Gmail's list view only gives us a short snippet (no images, truncated
  // text) — when a real Gmail message is selected, fetch its full body on
  // demand and sanitize the HTML before rendering, rather than pulling
  // full bodies for every message up front.
  useEffect(() => {
    setFullBodyHtml(null)
    if (!selectedEmail?.gmailId) return
    setLoadingBody(true)
    fetchGmailMessageBody(selectedEmail.gmailId)
      .then(({ html, text }) => {
        const raw = html || (text ? `<pre style="white-space:pre-wrap;font-family:inherit">${text}</pre>` : '')
        setFullBodyHtml(raw ? DOMPurify.sanitize(raw, { ADD_ATTR: ['target'] }) : null)
      })
      .catch(() => setFullBodyHtml(null))
      .finally(() => setLoadingBody(false))
  }, [selectedEmail?.gmailId])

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
            <div
              onClick={() => !gmailConnected && navigate('/settings')}
              className={`flex items-center gap-2 px-2.5 py-2 text-[13px] text-empire-text-secondary ${!gmailConnected ? 'cursor-pointer hover:text-white' : ''}`}
            >
              <div className={`w-2 h-2 rounded-full ${gmailConnected ? 'bg-empire-green' : 'bg-empire-text-dim'}`} />
              Gmail
              <span className="ml-auto text-[11px] text-empire-text-muted">
                {gmailConnected ? emails.length : 'Not connected'}
              </span>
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
            {loadingEmails && (
              <div className="flex flex-col items-center justify-center h-full text-center px-6">
                <MailIcon size={28} className="text-empire-text-dim mb-2 animate-pulse" />
                <p className="text-sm text-empire-text-muted">Loading your inbox…</p>
              </div>
            )}
            {!loadingEmails && emails.length === 0 && !gmailConnected && (
              <div className="flex flex-col items-center justify-center h-full text-center px-6">
                <MailIcon size={28} className="text-empire-text-dim mb-2" />
                <p className="text-sm text-empire-text-muted mb-3">
                  {backendConfigured ? 'Connect Gmail to see your real inbox here.' : 'Connect Supabase, then Gmail, to see your real inbox here.'}
                </p>
                <button onClick={() => navigate('/settings')} className="btn-primary text-xs">
                  Connect Gmail
                </button>
              </div>
            )}
            {!loadingEmails && (emails.length > 0 || gmailConnected) && filteredEmails.length === 0 && (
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
                  selectedEmail?.id === email.id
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
                {selectedEmail.gmailId ? (
                  loadingBody ? (
                    <div className="text-xs text-empire-text-muted">Loading full message…</div>
                  ) : fullBodyHtml ? (
                    // Sanitized with DOMPurify before ever reaching the DOM —
                    // raw email HTML is untrusted content (could otherwise
                    // carry scripts etc.), so this must never be skipped.
                    <div
                      className="text-[13px] leading-6 email-body-html"
                      dangerouslySetInnerHTML={{ __html: fullBodyHtml }}
                    />
                  ) : (
                    <div className="text-[13px] leading-6 text-empire-text-secondary whitespace-pre-line">
                      {selectedEmail.preview}
                    </div>
                  )
                ) : (
                  selectedEmail.thread.map(msg => {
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
                  })
                )}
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
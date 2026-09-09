import React, { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { UserIcon, ShieldIcon, CreditCardIcon, BellIcon, LinkIcon, GlobeIcon, SunIcon, MoonIcon, CheckIcon, LogOutIcon, TrashIcon, VideoIcon, MailIcon } from '../components/Icons'
import { user as mockUser, integrations, notificationSettings } from '../data/mockData'
import { useAppState } from '../state/AppState'
import { useAuth } from '../state/AuthContext'
import { isBackendConfigured, listOAuthAccounts, startOAuth } from '../lib/backend'

const socialPlatforms: { id: 'youtube' | 'instagram' | 'facebook' | 'tiktok'; label: string }[] = [
  { id: 'youtube', label: 'YouTube' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'tiktok', label: 'TikTok' },
]

// Gmail is its own separate connection from the social platforms above (its
// own OAuth scope, its own oauth_accounts row) so a person can connect one
// without the other — kept in its own card rather than merged into the
// YouTube/social list.
const gmailPlatform = { id: 'gmail' as const, label: 'Gmail' }

const SettingsPage: React.FC = () => {
  const { showToast, resetAllData, projects, tasks, contentItems } = useAppState()
  const { authUser, session, signOut } = useAuth()
  const displayName = authUser?.name || mockUser.name
  const displayEmail = authUser?.email || mockUser.email
  const displayAvatar = authUser?.initials || mockUser.avatar
  const [searchParams, setSearchParams] = useSearchParams()
  const [activeTab, setActiveTab] = useState('profile')
  const [darkMode, setDarkMode] = useState(true)
  const [notifs, setNotifs] = useState(notificationSettings)
  const [ints, setInts] = useState(integrations)
  const [twoFactorOn, setTwoFactorOn] = useState(false)
  const [resetArmed, setResetArmed] = useState(false)
  const [socialAccounts, setSocialAccounts] = useState<any[]>([])

  useEffect(() => {
    if (!isBackendConfigured) return
    listOAuthAccounts().then(setSocialAccounts).catch(() => {})
  }, [])

  useEffect(() => {
    const connected = searchParams.get('connected')
    const oauthError = searchParams.get('oauth_error')
    if (connected) {
      showToast(`Connected ${connected} 🎉`)
      setActiveTab('integrations')
      listOAuthAccounts().then(setSocialAccounts).catch(() => {})
      setSearchParams({}, { replace: true })
    } else if (oauthError) {
      showToast(`Couldn't connect ${searchParams.get('platform') ?? 'account'}: ${oauthError}`)
      setActiveTab('integrations')
      setSearchParams({}, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  const handleConnect = (platform: 'youtube' | 'instagram' | 'facebook' | 'tiktok' | 'gmail') => {
    if (!isBackendConfigured) {
      showToast('Connect Supabase first — see .env.example and SETUP.md')
      return
    }
    startOAuth(platform).catch(() => showToast(`Couldn't start ${platform} connection — check the Edge Function secrets.`))
  }

  const handleResetClick = () => {
    if (!resetArmed) {
      setResetArmed(true)
      return
    }
    resetAllData()
    setResetArmed(false)
  }

  const tabs = [
    { id: 'profile', label: 'Profile', icon: UserIcon },
    { id: 'account', label: 'Account', icon: ShieldIcon },
    { id: 'integrations', label: 'Integrations', icon: LinkIcon },
    { id: 'notifications', label: 'Notifications', icon: BellIcon },
    { id: 'billing', label: 'Billing', icon: CreditCardIcon },
    { id: 'security', label: 'Security', icon: ShieldIcon },
  ]

  const toggleIntegration = (name: string) => {
    setInts(prev => prev.map(i => i.name === name ? { ...i, connected: !i.connected } : i))
  }

  const toggleNotification = (label: string) => {
    setNotifs(prev => prev.map(n => n.label === label ? { ...n, enabled: !n.enabled } : n))
  }

  return (
    <div className="animate-fade-in h-[calc(100vh-112px)]">
      <div className="grid grid-cols-[200px_1fr] gap-4 h-full">
        {/* Settings Sidebar */}
        <div className="card flex flex-col p-2 h-fit">
          {tabs.map(tab => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all text-left w-full cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-empire-green/10 text-empire-green border border-empire-border-green'
                    : 'text-empire-text-secondary border border-transparent hover:bg-empire-bg-tertiary hover:text-white'
                }`}
              >
                <Icon size={16} />
                {tab.label}
              </button>
            )
          })}
          <div className="h-px bg-empire-border my-2" />
          <button
            onClick={() => (session ? signOut() : showToast('Signed out (demo mode — nothing to worry about here).'))}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium text-empire-red hover:bg-empire-red/10 transition-all text-left w-full cursor-pointer"
          >
            <LogOutIcon size={16} />
            Sign Out
          </button>
        </div>

        {/* Settings Content */}
        <div className="overflow-y-auto">
          {activeTab === 'profile' && (
            <div className="space-y-4">
              <div className="card">
                <h3 className="text-sm font-semibold text-white mb-4">Profile Information</h3>
                <div className="flex items-center gap-4 mb-6">
                  {authUser?.avatarUrl ? (
                    <img src={authUser.avatarUrl} alt={displayName} className="w-20 h-20 rounded-2xl object-cover" />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-empire-green to-empire-green-dim flex items-center justify-center text-2xl font-bold text-empire-bg">
                      {displayAvatar}
                    </div>
                  )}
                  <div>
                    <div className="text-lg font-bold text-white">{displayName}</div>
                    <div className="text-sm text-empire-text-muted">{displayEmail}</div>
                    <div className="text-xs text-empire-text-dim mt-1">{mockUser.bio}</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-empire-text-muted mb-1 block">Full Name</label>
                    <input type="text" value={displayName} disabled={!!session} readOnly={!!session} className="w-full h-10 bg-empire-bg-tertiary border border-empire-border rounded-xl px-3 text-sm text-white outline-none focus:border-empire-border-green transition-all disabled:opacity-60 disabled:cursor-not-allowed" />
                  </div>
                  <div>
                    <label className="text-xs text-empire-text-muted mb-1 block">Email</label>
                    <input type="email" value={displayEmail} disabled={!!session} readOnly={!!session} className="w-full h-10 bg-empire-bg-tertiary border border-empire-border rounded-xl px-3 text-sm text-white outline-none focus:border-empire-border-green transition-all disabled:opacity-60 disabled:cursor-not-allowed" />
                  </div>
                  <div>
                    <label className="text-xs text-empire-text-muted mb-1 block">Bio</label>
                    <input type="text" defaultValue={mockUser.bio} className="w-full h-10 bg-empire-bg-tertiary border border-empire-border rounded-xl px-3 text-sm text-white outline-none focus:border-empire-border-green transition-all" />
                  </div>
                  <div>
                    <label className="text-xs text-empire-text-muted mb-1 block">Timezone</label>
                    <div className="flex items-center gap-2 h-10 bg-empire-bg-tertiary border border-empire-border rounded-xl px-3 text-sm text-white">
                      <GlobeIcon size={14} />
                      {mockUser.timezone}
                    </div>
                  </div>
                </div>
              </div>

              <div className="card">
                <h3 className="text-sm font-semibold text-white mb-4">Appearance</h3>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {darkMode ? <MoonIcon size={16} /> : <SunIcon size={16} />}
                    <span className="text-sm text-empire-text-secondary">{darkMode ? 'Dark Mode' : 'Light Mode'}</span>
                  </div>
                  <button
                    onClick={() => setDarkMode(!darkMode)}
                    className={`w-12 h-6 rounded-full transition-all relative cursor-pointer ${darkMode ? 'bg-empire-green' : 'bg-empire-bg-tertiary border border-empire-border'}`}
                  >
                    <div className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-all ${darkMode ? 'left-6' : 'left-0.5'}`} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'integrations' && (
            <div className="space-y-4">
              <div className="card">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-sm font-semibold text-white">Social Accounts</h3>
                  {!isBackendConfigured && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-empire-amber/15 text-empire-amber font-medium">Supabase not connected</span>
                  )}
                </div>
                <p className="text-xs text-empire-text-muted mb-4">
                  Real OAuth connections used by the Content Calendar to publish posts. Requires the Supabase backend and each platform's API keys — see .env.example.
                </p>
                <div className="space-y-3">
                  {socialPlatforms.map(platform => {
                    const account = socialAccounts.find(a => a.platform === platform.id)
                    return (
                      <div key={platform.id} className="flex items-center justify-between p-3 rounded-xl bg-empire-bg-tertiary border border-empire-border hover:border-empire-border-green transition-all">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-empire-bg-secondary border border-empire-border flex items-center justify-center text-empire-text-secondary">
                            <VideoIcon size={16} />
                          </div>
                          <div>
                            <div className="text-sm font-medium text-white">{platform.label}</div>
                            <div className="text-xs text-empire-text-muted">
                              {account ? `Connected ${new Date(account.connected_at).toLocaleDateString()}` : 'Not connected'}
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => handleConnect(platform.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                            account
                              ? 'bg-empire-green/15 text-empire-green hover:bg-empire-green/25'
                              : 'bg-empire-bg-secondary border border-empire-border text-empire-text-muted hover:text-white hover:border-empire-border-green'
                          }`}
                        >
                          {account ? 'Reconnect' : 'Connect'}
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="card">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-sm font-semibold text-white">Gmail</h3>
                </div>
                <p className="text-xs text-empire-text-muted mb-4">
                  Read-only access used to show your real messages in the Inbox. Separate from the YouTube connection above — connect or disconnect either independently.
                </p>
                {(() => {
                  const account = socialAccounts.find(a => a.platform === 'gmail')
                  return (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-empire-bg-tertiary border border-empire-border hover:border-empire-border-green transition-all">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-empire-bg-secondary border border-empire-border flex items-center justify-center text-empire-text-secondary">
                          <MailIcon size={16} />
                        </div>
                        <div>
                          <div className="text-sm font-medium text-white">{gmailPlatform.label}</div>
                          <div className="text-xs text-empire-text-muted">
                            {account ? `Connected ${new Date(account.connected_at).toLocaleDateString()}` : 'Not connected'}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => handleConnect(gmailPlatform.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          account
                            ? 'bg-empire-green/15 text-empire-green hover:bg-empire-green/25'
                            : 'bg-empire-bg-secondary border border-empire-border text-empire-text-muted hover:text-white hover:border-empire-border-green'
                        }`}
                      >
                        {account ? 'Reconnect' : 'Connect'}
                      </button>
                    </div>
                  )
                })()}
              </div>

              <div className="card">
                <h3 className="text-sm font-semibold text-white mb-4">Other Connected Services</h3>
                <div className="space-y-3">
                  {ints.map(integration => (
                    <div key={integration.name} className="flex items-center justify-between p-3 rounded-xl bg-empire-bg-tertiary border border-empire-border hover:border-empire-border-green transition-all">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-empire-bg-secondary border border-empire-border flex items-center justify-center text-empire-text-secondary">
                          <LinkIcon size={16} />
                        </div>
                        <div>
                          <div className="text-sm font-medium text-white">{integration.name}</div>
                          <div className="text-xs text-empire-text-muted">
                            {integration.connected ? 'Connected' : 'Not connected'}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => toggleIntegration(integration.name)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          integration.connected
                            ? 'bg-empire-green/15 text-empire-green hover:bg-empire-green/25'
                            : 'bg-empire-bg-secondary border border-empire-border text-empire-text-muted hover:text-white hover:border-empire-border-green'
                        }`}
                      >
                        {integration.connected ? 'Connected' : 'Connect'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="card">
              <h3 className="text-sm font-semibold text-white mb-4">Notification Preferences</h3>
              <div className="space-y-2">
                {notifs.map(notif => (
                  <div key={notif.label} className="flex items-center justify-between p-3 rounded-xl hover:bg-empire-bg-tertiary transition-all">
                    <span className="text-sm text-empire-text-secondary">{notif.label}</span>
                    <button
                      onClick={() => toggleNotification(notif.label)}
                      className={`w-10 h-5 rounded-full transition-all relative cursor-pointer ${
                        notif.enabled ? 'bg-empire-green' : 'bg-empire-bg-tertiary border border-empire-border'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all ${notif.enabled ? 'left-5' : 'left-0.5'}`} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'billing' && (
            <div className="space-y-4">
              <div className="card">
                <h3 className="text-sm font-semibold text-white mb-4">Current Plan</h3>
                <div className="p-4 rounded-xl bg-gradient-to-r from-empire-green/10 to-empire-cyan/10 border border-empire-border-green">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-lg font-bold text-white">Empire Pro</div>
                      <div className="text-sm text-empire-green font-semibold">$9.99/month</div>
                    </div>
                    <div className="px-3 py-1.5 rounded-lg bg-empire-green/20 text-empire-green text-xs font-bold">
                      Active
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex gap-2">
                  <button onClick={() => showToast('Plan upgrade flow started — check your email for next steps.')} className="btn-primary text-xs">Upgrade Plan</button>
                  <button onClick={() => showToast('Opening subscription management...')} className="btn-ghost text-xs">Manage Subscription</button>
                </div>
              </div>

              <div className="card">
                <h3 className="text-sm font-semibold text-white mb-4">Usage</h3>
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-empire-text-secondary">Projects</span>
                      <span className="text-white font-medium">{projects.length} / 10</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-empire-bg-tertiary overflow-hidden">
                      <div className="h-full rounded-full bg-empire-green" style={{ width: `${Math.min(100, (projects.length / 10) * 100)}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'account' && (
            <div className="card">
              <h3 className="text-sm font-semibold text-white mb-4">Account Information</h3>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 rounded-xl bg-empire-bg-tertiary border border-empire-border">
                    <div className="text-xs text-empire-text-muted mb-1">Member Since</div>
                    <div className="text-sm font-semibold text-white">{mockUser.memberSince}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-empire-bg-tertiary border border-empire-border">
                    <div className="text-xs text-empire-text-muted mb-1">Plan</div>
                    <div className="text-sm font-semibold text-empire-green">{mockUser.plan}</div>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-empire-bg-tertiary border border-empire-border">
                  <div className="text-xs text-empire-text-muted mb-1">Account Stats</div>
                  <div className="grid grid-cols-3 gap-4 mt-2">
                    <div className="text-center">
                      <div className="text-lg font-bold text-white font-mono">{projects.length}</div>
                      <div className="text-[10px] text-empire-text-muted">Projects</div>
                    </div>
                    <div className="text-center">
                      <div className="text-lg font-bold text-white font-mono">{tasks.filter(t => t.status === 'completed').length}</div>
                      <div className="text-[10px] text-empire-text-muted">Tasks Done</div>
                    </div>
                    <div className="text-center">
                      <div className="text-lg font-bold text-white font-mono">{contentItems.length}</div>
                      <div className="text-[10px] text-empire-text-muted">Content</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-4">
              <div className="card">
                <h3 className="text-sm font-semibold text-white mb-4">Security Settings</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-empire-bg-tertiary border border-empire-border">
                    <div className="flex items-center gap-3">
                      <ShieldIcon size={16} className="text-empire-green" />
                      <div>
                        <div className="text-sm font-medium text-white">Two-Factor Authentication</div>
                        <div className="text-xs text-empire-text-muted">Add an extra layer of security</div>
                      </div>
                    </div>
                    <button
                      onClick={() => { setTwoFactorOn(v => !v); showToast(twoFactorOn ? 'Two-factor authentication disabled.' : 'Two-factor authentication enabled.') }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        twoFactorOn ? 'bg-empire-green/15 text-empire-green hover:bg-empire-green/25' : 'bg-empire-bg-secondary border border-empire-border text-empire-text-muted hover:text-white hover:border-empire-border-green'
                      }`}
                    >
                      {twoFactorOn ? 'Enabled' : 'Enable'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-empire-bg-tertiary border border-empire-border">
                    <div className="flex items-center gap-3">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-empire-amber"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                      <div>
                        <div className="text-sm font-medium text-white">{session ? 'Sign-in method' : 'Change Password'}</div>
                        <div className="text-xs text-empire-text-muted">{session ? 'Managed by Google — no password to reset here' : 'Keep your account secure with a strong password'}</div>
                      </div>
                    </div>
                    {!session && (
                      <button
                        onClick={() => showToast(`Password reset link sent to ${displayEmail}`)}
                        className="px-3 py-1.5 rounded-lg bg-empire-bg-secondary border border-empire-border text-empire-text-muted text-xs font-semibold hover:text-white hover:border-empire-border-green transition-all cursor-pointer"
                      >
                        Update
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="card border-empire-red/20">
                <h3 className="text-sm font-semibold text-white mb-1">Danger Zone</h3>
                <p className="text-xs text-empire-text-muted mb-4">
                  Empire HQ saves all your tasks, projects, emails, and content locally in this browser so they survive a refresh. This clears it and restores the original demo data.
                </p>
                <div className="flex items-center justify-between p-3 rounded-xl bg-empire-red/5 border border-empire-red/20">
                  <div className="flex items-center gap-3">
                    <TrashIcon size={16} className="text-empire-red" />
                    <div>
                      <div className="text-sm font-medium text-white">Reset app data</div>
                      <div className="text-xs text-empire-text-muted">Clears locally saved changes and restores demo data</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {resetArmed && (
                      <button
                        onClick={() => setResetArmed(false)}
                        className="px-3 py-1.5 rounded-lg bg-empire-bg-secondary border border-empire-border text-empire-text-muted text-xs font-semibold hover:text-white transition-all cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      onClick={handleResetClick}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        resetArmed
                          ? 'bg-empire-red text-white hover:bg-empire-red/90'
                          : 'bg-empire-red/15 text-empire-red hover:bg-empire-red/25'
                      }`}
                    >
                      {resetArmed ? 'Confirm reset' : 'Reset Data'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default SettingsPage

import React, { useState, useEffect, useMemo } from 'react'
import { TrendingUpIcon, ArrowRightIcon, RepeatIcon, BarChart3Icon } from '../components/Icons'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { useAppState } from '../state/AppState'
import { isBackendConfigured, syncAnalytics, listAnalyticsDaily } from '../lib/backend'

interface AnalyticsRow {
  platform: string
  date: string
  views: number
  engagement: number
  followers_gained: number
  revenue: number
}

const fmtCompact = (n: number) => {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`
  return String(n)
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-empire-bg-card border border-empire-border-green rounded-xl p-3 shadow-xl">
        <p className="text-xs text-empire-text-muted mb-1">{label}</p>
        <p className="text-sm font-bold text-empire-green font-mono">
          {payload[0].value.toLocaleString()} views
        </p>
      </div>
    )
  }
  return null
}

const platformIcons: Record<string, { color: string; bg: string }> = {
  YouTube: { color: '#fca5a5', bg: 'bg-red-500/15' },
  Instagram: { color: '#d8b4fe', bg: 'bg-purple-500/15' },
  TikTok: { color: '#67e8f9', bg: 'bg-cyan-500/15' },
  Facebook: { color: '#93c5fd', bg: 'bg-blue-500/15' },
}

const AnalyticsPage: React.FC = () => {
  const { showToast } = useAppState()
  const [chartPeriod, setChartPeriod] = useState('30d')
  const [syncing, setSyncing] = useState(false)
  const [liveRows, setLiveRows] = useState<AnalyticsRow[] | null>(null)
  const periods = [
    { label: '7 days', value: '7d' },
    { label: '30 days', value: '30d' },
    { label: '90 days', value: '90d' },
    { label: 'This year', value: 'year' },
  ]

  useEffect(() => {
    if (!isBackendConfigured) return
    listAnalyticsDaily().then(rows => { if (rows.length) setLiveRows(rows) }).catch(() => {})
  }, [])

  const handleSync = async () => {
    if (!isBackendConfigured) {
      showToast('Connect Supabase + a platform account to pull live analytics — see .env.example')
      return
    }
    setSyncing(true)
    try {
      const result: any = await syncAnalytics()
      if (result?.note) {
        showToast(result.note)
      } else {
        showToast(`Synced analytics for: ${Object.keys(result?.results ?? {}).join(', ') || 'no connected accounts'}`)
        const rows = await listAnalyticsDaily()
        if (rows.length) setLiveRows(rows)
      }
    } catch (e) {
      showToast(`Sync failed: ${e instanceof Error ? e.message : 'unknown error'}`)
    } finally {
      setSyncing(false)
    }
  }

  // Derived, real numbers from the synced rows — no numbers are shown unless
  // they came from an actual sync.
  const derived = useMemo(() => {
    if (!liveRows || liveRows.length === 0) return null

    const totalViews = liveRows.reduce((sum, r) => sum + r.views, 0)
    const totalFollowers = liveRows.reduce((sum, r) => sum + r.followers_gained, 0)
    const totalRevenue = liveRows.reduce((sum, r) => sum + r.revenue, 0)
    const avgEngagement = liveRows.reduce((sum, r) => sum + r.engagement, 0) / liveRows.length

    const metrics = [
      { label: 'Total Views', value: fmtCompact(totalViews) },
      { label: 'Avg Engagement', value: `${avgEngagement.toFixed(1)}%` },
      { label: 'New Followers', value: fmtCompact(totalFollowers) },
      { label: 'Revenue', value: `$${totalRevenue.toLocaleString()}` },
    ]

    const byDate = new Map<string, number>()
    for (const r of liveRows) byDate.set(r.date, (byDate.get(r.date) || 0) + r.views)
    const chartData = Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, views]) => ({ date, views }))

    const byPlatform = new Map<string, { views: number; engagementSum: number; revenue: number; rows: number }>()
    for (const r of liveRows) {
      const cur = byPlatform.get(r.platform) || { views: 0, engagementSum: 0, revenue: 0, rows: 0 }
      cur.views += r.views
      cur.engagementSum += r.engagement
      cur.revenue += r.revenue
      cur.rows += 1
      byPlatform.set(r.platform, cur)
    }
    const platforms = Array.from(byPlatform.entries())
      .map(([name, v]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        views: totalViews ? `${Math.round((v.views / totalViews) * 100)}%` : '0%',
        engagement: `${(v.engagementSum / v.rows).toFixed(1)}%`,
        revenue: `$${v.revenue.toLocaleString()}`,
      }))
      .sort((a, b) => b.views.localeCompare(a.views))

    return { metrics, chartData, platforms, totalRevenue }
  }, [liveRows])

  return (
    <div className="animate-fade-in space-y-5">
      {/* Live sync banner */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Analytics</h2>
          <p className="text-xs text-empire-text-muted mt-0.5">
            {liveRows ? `${liveRows.length} live data point(s) synced from connected platforms` : 'No analytics synced yet — connect a platform in Settings, then sync'}
          </p>
        </div>
        <button onClick={handleSync} disabled={syncing} className="btn-secondary text-xs disabled:opacity-60">
          <RepeatIcon size={13} className={syncing ? 'animate-spin' : ''} />
          {syncing ? 'Syncing…' : 'Sync live data'}
        </button>
      </div>

      {!derived ? (
        <div className="card flex flex-col items-center justify-center text-center py-16 gap-3">
          <div className="w-12 h-12 rounded-xl bg-empire-bg-tertiary border border-empire-border flex items-center justify-center text-empire-text-muted">
            <BarChart3Icon size={22} />
          </div>
          <h3 className="text-sm font-semibold text-white">No analytics yet</h3>
          <p className="text-xs text-empire-text-muted max-w-[360px]">
            Connect a platform account under Settings → Integrations, then hit "Sync live data" above to pull real views, engagement, and revenue numbers here.
          </p>
        </div>
      ) : (
        <>
          {/* Metrics */}
          <div className="grid grid-cols-4 gap-4">
            {derived.metrics.map((metric, i) => (
              <div key={i} className="metric-card">
                <div className="text-xs text-empire-text-muted font-medium mb-2">{metric.label}</div>
                <div className="text-[28px] font-extrabold text-white leading-none mb-1.5 font-mono">{metric.value}</div>
              </div>
            ))}
          </div>

          {/* Main Chart */}
          <div className="card">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-[15px] font-bold text-white">Views Over Time</h3>
                <p className="text-xs text-empire-text-muted mt-0.5">Track your content performance</p>
              </div>
              <div className="flex gap-0.5 bg-empire-bg-tertiary rounded-xl p-0.5 border border-empire-border">
                {periods.map(period => (
                  <button
                    key={period.value}
                    onClick={() => setChartPeriod(period.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      chartPeriod === period.value
                        ? 'bg-empire-bg-card text-empire-green border border-empire-border-green shadow-[0_0_8px_rgba(34,197,94,0.08)]'
                        : 'text-empire-text-muted hover:text-empire-text-secondary'
                    }`}
                  >
                    {period.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={derived.chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="viewsGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22c55e" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis
                    dataKey="date"
                    stroke="rgba(255,255,255,0.1)"
                    tick={{ fill: '#6b7280', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="rgba(255,255,255,0.1)"
                    tick={{ fill: '#6b7280', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value) => fmtCompact(value)}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="views"
                    stroke="#22c55e"
                    strokeWidth={2}
                    fill="url(#viewsGradient)"
                    dot={{ fill: '#22c55e', strokeWidth: 0, r: 3 }}
                    activeDot={{ r: 5, fill: '#4ade80', stroke: '#22c55e', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Platform Performance & Revenue */}
          <div className="grid grid-cols-2 gap-4">
            {/* Platform Performance */}
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-white">Top Platforms</h3>
              </div>
              <div className="space-y-4">
                {derived.platforms.map((platform, i) => {
                  const style = platformIcons[platform.name] || platformIcons.YouTube
                  return (
                    <div key={i} className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-lg ${style.bg} flex items-center justify-center flex-shrink-0`}>
                        <span className="text-sm font-bold" style={{ color: style.color }}>{platform.name[0]}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-white">{platform.name}</span>
                          <span className="text-xs text-empire-text-muted">{platform.views}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-empire-bg-tertiary overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-empire-green to-empire-green-bright"
                            style={{ width: platform.views }}
                          />
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className="text-xs text-empire-text-muted">{platform.engagement} eng.</div>
                        <div className="text-[10px] text-empire-text-muted">{platform.revenue}</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Revenue */}
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-white">Revenue</h3>
                <span className="text-xs text-empire-text-muted">Synced period</span>
              </div>
              <div className="mt-1 p-3 rounded-xl bg-gradient-to-r from-empire-green/10 to-empire-cyan/10 border border-empire-border-green">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-empire-green font-medium">Total Revenue</div>
                    <div className="text-2xl font-black text-white font-mono">${derived.totalRevenue.toLocaleString()}</div>
                  </div>
                  <TrendingUpIcon size={16} className="text-empire-green" />
                </div>
              </div>
              <div className="mt-3 space-y-2">
                {derived.platforms.map((platform, i) => (
                  <div key={i} className="flex items-center justify-between p-2.5 rounded-lg bg-empire-bg-tertiary border border-empire-border">
                    <span className="text-xs text-empire-text-secondary">{platform.name}</span>
                    <span className="text-xs font-semibold text-white">{platform.revenue}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default AnalyticsPage

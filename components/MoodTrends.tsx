'use client'

import React, { useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
  Cell,
  PieChart,
  Pie
} from 'recharts'
import {
  TrendingUp,
  TrendingDown,
  BarChart3,
  Calendar,
  Sparkles,
  Award,
  Activity
} from 'lucide-react'
import { MOOD_DEFINITIONS, getMoodMeta, getMoodEmoji, getMoodHex } from '@/utils/moodColors'
import type { JournalEntryItem, ReportsStats } from '@/components/Dashboard'

export interface DailyTrendItem {
  date: string
  count: number
  avg_intensity: number
  dominant_mood: string
  moods: Record<string, number>
}

export interface PeriodComparisonData {
  has_previous: boolean
  current_total: number
  previous_total: number
  total_change: number
  current_avg_intensity: number
  previous_avg_intensity: number
  intensity_change: number
  most_common_mood: string
  previous_most_common_mood: string
}

interface MoodTrendsProps {
  entries: JournalEntryItem[]
  stats: ReportsStats | null
  dailyTrends?: DailyTrendItem[]
  comparison?: PeriodComparisonData | null
  timeRange: 'weekly' | 'monthly' | 'all'
  setTimeRange: (range: 'weekly' | 'monthly' | 'all') => void
}

export function MoodTrends({
  entries,
  stats,
  dailyTrends = [],
  comparison,
  timeRange,
  setTimeRange
}: MoodTrendsProps) {
  // 1. Calculate mood distribution data for Pie & Bar charts
  const moodDistributionData = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const e of entries) {
      const m = e.mood.toLowerCase()
      counts[m] = (counts[m] || 0) + 1
    }

    return Object.entries(counts).map(([mood, count]) => {
      const meta = getMoodMeta(mood)
      const percent = entries.length > 0 ? Math.round((count / entries.length) * 100) : 0
      return {
        mood: meta.label,
        key: mood,
        count,
        percent,
        color: meta.hex,
        emoji: meta.emoji
      }
    }).sort((a, b) => b.count - a.count)
  }, [entries])

  // 2. Timeline data: Group entries by day or week
  const timelineData = useMemo(() => {
    if (dailyTrends.length > 0) {
      return dailyTrends.map((d) => ({
        date: d.date.slice(5), // "MM-DD"
        fullDate: d.date,
        count: d.count,
        avg_intensity: d.avg_intensity,
        dominant_mood: d.dominant_mood,
        emoji: getMoodEmoji(d.dominant_mood),
        color: getMoodHex(d.dominant_mood)
      }))
    }

    // Fallback if dailyTrends not provided by backend
    const dayMap = new Map<string, { count: number; intensities: number[]; moods: Record<string, number> }>()
    for (const e of entries) {
      const day = e.date.slice(0, 10)
      if (!dayMap.has(day)) {
        dayMap.set(day, { count: 0, intensities: [], moods: {} })
      }
      const item = dayMap.get(day)!
      item.count += 1
      if (e.intensity) item.intensities.push(e.intensity)
      const m = e.mood.toLowerCase()
      item.moods[m] = (item.moods[m] || 0) + 1
    }

    const sortedDays = Array.from(dayMap.keys()).sort()
    return sortedDays.map((day) => {
      const item = dayMap.get(day)!
      const avg = item.intensities.length > 0
        ? Math.round((item.intensities.reduce((a, b) => a + b, 0) / item.intensities.length) * 10) / 10
        : 6
      const dominant = Object.entries(item.moods).sort((a, b) => b[1] - a[1])[0]?.[0] || 'calm'
      return {
        date: day.slice(5),
        fullDate: day,
        count: item.count,
        avg_intensity: avg,
        dominant_mood: dominant,
        emoji: getMoodEmoji(dominant),
        color: getMoodHex(dominant)
      }
    })
  }, [dailyTrends, entries])

  const totalEntries = stats?.total_entries ?? entries.length
  const predominantMood = stats?.most_common_mood || (moodDistributionData[0]?.key ?? '—')
  const avgIntensity = stats?.avg_intensity ?? (entries.length > 0 ? 6.5 : 0)
  const predominantMeta = getMoodMeta(predominantMood)

  return (
    <div className="space-y-6">
      {/* Time Range Selector & Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-border/40">
        <div>
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            <span>Mood Trends & Emotional Dynamics</span>
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real data aggregated from your SQLite journal database
          </p>
        </div>

        {/* View Period Selector Tabs */}
        <div className="inline-flex rounded-lg border border-border p-1 bg-muted/30 self-end sm:self-auto text-xs font-medium">
          <button
            onClick={() => setTimeRange('weekly')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              timeRange === 'weekly'
                ? 'bg-background text-foreground shadow-2xs font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Past 7 Days
          </button>
          <button
            onClick={() => setTimeRange('monthly')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              timeRange === 'monthly'
                ? 'bg-background text-foreground shadow-2xs font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Past 30 Days
          </button>
          <button
            onClick={() => setTimeRange('all')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              timeRange === 'all'
                ? 'bg-background text-foreground shadow-2xs font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            All Time
          </button>
        </div>
      </div>

      {/* Summary KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Entries */}
        <Card className="shadow-2xs">
          <CardHeader className="pb-1.5">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Total Reflections
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-extrabold">{totalEntries}</span>
              {comparison?.has_previous && (
                <span
                  className={`text-xs font-medium flex items-center gap-0.5 ${
                    comparison.total_change >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'
                  }`}
                >
                  {comparison.total_change >= 0 ? (
                    <TrendingUp className="h-3.5 w-3.5" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5" />
                  )}
                  {comparison.total_change >= 0 ? `+${comparison.total_change}` : comparison.total_change} vs prev
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">saved journal submissions</p>
          </CardContent>
        </Card>

        {/* Predominant Mood */}
        <Card className="shadow-2xs">
          <CardHeader className="pb-1.5">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Predominant Mood
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-3xl">{predominantMeta.emoji}</span>
              <div>
                <p className="text-lg font-bold capitalize leading-tight">{predominantMeta.label}</p>
                <p className="text-xs text-muted-foreground">
                  {moodDistributionData[0]?.count ?? 0} entries ({moodDistributionData[0]?.percent ?? 0}%)
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Average Intensity */}
        <Card className="shadow-2xs">
          <CardHeader className="pb-1.5">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Average Intensity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-extrabold">
                {typeof avgIntensity === 'number' ? avgIntensity.toFixed(1) : avgIntensity}
                <span className="text-xs font-normal text-muted-foreground ml-1">/10</span>
              </span>
              {comparison?.has_previous && comparison.intensity_change !== 0 && (
                <span className="text-xs text-muted-foreground">
                  {comparison.intensity_change > 0 ? `+${comparison.intensity_change}` : comparison.intensity_change} shift
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">measured emotional intensity</p>
          </CardContent>
        </Card>

        {/* Active Days */}
        <Card className="shadow-2xs">
          <CardHeader className="pb-1.5">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Active Journal Days
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-extrabold">{timelineData.length}</span>
              <span className="text-xs text-muted-foreground">days recorded</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">consistent journaling habit</p>
          </CardContent>
        </Card>
      </div>

      {/* Visualizations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Mood Over Time / Emotional Intensity Chart (7 cols) */}
        <Card className="lg:col-span-7 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4 text-primary" />
                <span>Recorded Intensity Over Time</span>
              </span>
              <span className="text-xs font-normal text-muted-foreground">1-10 Scale</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Daily average emotional intensity tracked across entries
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {timelineData.length === 0 ? (
              <div className="h-[280px] flex items-center justify-center text-sm text-muted-foreground">
                No timeline records available for this filter period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={timelineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ opacity: 0.3 }}
                  />
                  <YAxis
                    domain={[0, 10]}
                    ticks={[2, 4, 6, 8, 10]}
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ opacity: 0.3 }}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload
                        return (
                          <div className="p-2.5 rounded-lg border border-border bg-popover shadow-md text-xs space-y-1">
                            <p className="font-semibold text-foreground">{data.fullDate}</p>
                            <p className="text-primary flex items-center gap-1">
                              <span>Intensity:</span>
                              <span className="font-bold">{data.avg_intensity}/10</span>
                            </p>
                            <p className="text-muted-foreground flex items-center gap-1">
                              <span>Dominant:</span>
                              <span>{data.emoji}</span>
                              <span className="capitalize">{data.dominant_mood}</span>
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {data.count} {data.count === 1 ? 'entry' : 'entries'} recorded
                            </p>
                          </div>
                        )
                      }
                      return null
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="avg_intensity"
                    name="Intensity"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2.5}
                    dot={{ fill: 'hsl(var(--primary))', r: 4 }}
                    activeDot={{ r: 6, stroke: 'hsl(var(--background))', strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Mood Distribution Chart (5 cols) */}
        <Card className="lg:col-span-5 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold flex items-center gap-1.5">
              <Award className="h-4 w-4 text-primary" />
              <span>Mood Distribution</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Count of saved journal entries categorized by mood
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {moodDistributionData.length === 0 ? (
              <div className="h-[280px] flex items-center justify-center text-sm text-muted-foreground">
                No mood distribution records available.
              </div>
            ) : (
              <div className="space-y-4">
                <ResponsiveContainer width="100%" height={170}>
                  <BarChart data={moodDistributionData} margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />
                    <XAxis
                      dataKey="mood"
                      tick={{ fontSize: 10 }}
                      tickLine={false}
                      axisLine={{ opacity: 0.3 }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 10 }}
                      tickLine={false}
                      axisLine={{ opacity: 0.3 }}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const item = payload[0].payload
                          return (
                            <div className="p-2 rounded bg-popover border border-border shadow text-xs">
                              <p className="font-semibold flex items-center gap-1">
                                <span>{item.emoji}</span>
                                <span>{item.mood}:</span>
                                <span className="text-primary font-bold">{item.count}</span>
                              </p>
                              <p className="text-muted-foreground text-[11px]">{item.percent}% of total</p>
                            </div>
                          )
                        }
                        return null
                      }}
                    />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {moodDistributionData.map((entry, index) => (
                        <Cell key={`bar-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>

                {/* Mood List Breakdown with Percentage Bars */}
                <div className="space-y-1.5 max-h-[100px] overflow-y-auto pr-1">
                  {moodDistributionData.map((item) => (
                    <div key={item.key} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 w-24">
                        <span>{item.emoji}</span>
                        <span className="font-medium capitalize text-foreground truncate">{item.mood}</span>
                      </div>
                      <div className="flex-1 mx-2 bg-muted/60 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${item.percent}%`, backgroundColor: item.color }}
                        />
                      </div>
                      <span className="text-[11px] text-muted-foreground w-12 text-right">
                        {item.count} ({item.percent}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Period Comparison Card */}
      {comparison?.has_previous && (
        <Card className="border-border/60 bg-muted/20 shadow-2xs">
          <CardHeader className="py-3 px-4">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" />
              <span>Period Comparison Analysis</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="py-2 px-4 text-xs text-muted-foreground">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <span className="font-medium text-foreground">Activity Change: </span>
                <span>
                  {comparison.total_change >= 0 ? `+${comparison.total_change}` : comparison.total_change} reflections
                  compared to the prior period ({comparison.previous_total} total).
                </span>
              </div>
              <div>
                <span className="font-medium text-foreground">Intensity Shift: </span>
                <span>
                  {comparison.intensity_change >= 0 ? `+${comparison.intensity_change}` : comparison.intensity_change} points
                  (currently {comparison.current_avg_intensity} vs previous {comparison.previous_avg_intensity}).
                </span>
              </div>
              <div>
                <span className="font-medium text-foreground">Mood Continuity: </span>
                <span>
                  Predominant feeling shifted from{' '}
                  <span className="capitalize font-semibold text-foreground">
                    {comparison.previous_most_common_mood || 'none'}
                  </span>{' '}
                  to{' '}
                  <span className="capitalize font-semibold text-foreground">
                    {comparison.most_common_mood}
                  </span>.
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
export default MoodTrends


'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  RefreshCw,
  Calendar as CalendarIcon,
  Sparkles,
  AlertCircle,
  TrendingUp,
  BookOpen,
  Filter,
  X,
  Clock
} from 'lucide-react'
import { MOOD_DEFINITIONS, getMoodMeta } from '@/utils/moodColors'
import { MoodCalendar } from '@/components/MoodCalendar'
import { MoodTrends, type DailyTrendItem, type PeriodComparisonData } from '@/components/MoodTrends'

const BACKEND_URL =
  typeof window !== 'undefined'
    ? (process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://127.0.0.1:8003')
    : 'http://127.0.0.1:8003'

export interface JournalEntryItem {
  id: number
  date: string
  mood: string
  intensity: number
  summary: string
  journal_text: string
  ai_response: string
  topic_name?: number | null
}

export interface ReportsStats {
  total_entries: number
  most_common_mood: string
  avg_intensity: number
  mood_counts: Record<string, number>
}

export default function EmotionDashboard() {
  // Navigation tab: 'calendar' | 'trends' | 'history'
  const [activeTab, setActiveTab] = useState<'calendar' | 'trends' | 'history'>('calendar')

  // Data states
  const [entries, setEntries] = useState<JournalEntryItem[]>([])
  const [stats, setStats] = useState<ReportsStats | null>(null)
  const [dailyTrends, setDailyTrends] = useState<DailyTrendItem[]>([])
  const [comparison, setComparison] = useState<PeriodComparisonData | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  // Filter states
  const [selectedMood, setSelectedMood] = useState<string | null>(null)
  const [startDate, setStartDate] = useState<string>('')
  const [endDate, setEndDate] = useState<string>('')
  const [timeRange, setTimeRange] = useState<'weekly' | 'monthly' | 'all'>('all')
  const [expandedId, setExpandedId] = useState<number | null>(null)

  // Fetch data from backend with query parameters
  const fetchReports = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      if (startDate) params.set('start_date', startDate)
      if (endDate) params.set('end_date', endDate)
      if (selectedMood && selectedMood !== 'all') params.set('mood', selectedMood)
      params.set('view', timeRange)

      const queryString = params.toString() ? `?${params.toString()}` : ''
      const res = await fetch(`${BACKEND_URL}/api/reports${queryString}`)
      if (!res.ok) {
        throw new Error(`Server returned HTTP ${res.status}: ${res.statusText}`)
      }
      const data = await res.json()
      if (data.success && Array.isArray(data.entries)) {
        setEntries(data.entries)
        setStats(data.stats || null)
        setDailyTrends(data.daily_trends || [])
        setComparison(data.comparison || null)
      } else {
        throw new Error('Unexpected data format from reports endpoint')
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load reports.'
      setError(`${msg} (Backend: ${BACKEND_URL})`)
    } finally {
      setLoading(false)
    }
  }, [startDate, endDate, selectedMood, timeRange])

  useEffect(() => {
    fetchReports()
  }, [fetchReports])

  // Handle Preset Time-Range selection
  const handleTimeRangePreset = (range: 'weekly' | 'monthly' | 'all') => {
    setTimeRange(range)
    const now = new Date()
    const y = now.getFullYear()
    const m = String(now.getMonth() + 1).padStart(2, '0')
    const d = String(now.getDate()).padStart(2, '0')
    const todayStr = `${y}-${m}-${d}`

    if (range === 'weekly') {
      const past7 = new Date()
      past7.setDate(past7.getDate() - 7)
      const past7Str = `${past7.getFullYear()}-${String(past7.getMonth() + 1).padStart(2, '0')}-${String(past7.getDate()).padStart(2, '0')}`
      setStartDate(past7Str)
      setEndDate(todayStr)
    } else if (range === 'monthly') {
      const past30 = new Date()
      past30.setDate(past30.getDate() - 30)
      const past30Str = `${past30.getFullYear()}-${String(past30.getMonth() + 1).padStart(2, '0')}-${String(past30.getDate()).padStart(2, '0')}`
      setStartDate(past30Str)
      setEndDate(todayStr)
    } else {
      setStartDate('')
      setEndDate('')
    }
  }

  const resetFilters = () => {
    setSelectedMood(null)
    setStartDate('')
    setEndDate('')
    setTimeRange('all')
  }

  const hasActiveFilters = Boolean(selectedMood || startDate || endDate || timeRange !== 'all')

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-border/50">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
            Mood Calendar & Trends
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Explore daily mood patterns, emotional intensity over time, and journal reflections
          </p>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchReports}
            disabled={loading}
            className="flex items-center gap-1.5 h-9"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="pt-4 pb-4">
            <div className="flex gap-2 items-center text-destructive">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <p className="text-sm font-medium">Could not load reports: {error}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filter Toolbar */}
      <Card className="shadow-2xs border-border/60">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left: Quick Date Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-muted-foreground mr-1 flex items-center gap-1">
                <Filter className="h-3.5 w-3.5" />
                <span>Presets:</span>
              </span>
              <button
                onClick={() => handleTimeRangePreset('weekly')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  timeRange === 'weekly'
                    ? 'bg-primary text-primary-foreground font-semibold'
                    : 'bg-muted/60 text-muted-foreground hover:text-foreground'
                }`}
              >
                Past 7 Days
              </button>
              <button
                onClick={() => handleTimeRangePreset('monthly')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  timeRange === 'monthly'
                    ? 'bg-primary text-primary-foreground font-semibold'
                    : 'bg-muted/60 text-muted-foreground hover:text-foreground'
                }`}
              >
                Past 30 Days
              </button>
              <button
                onClick={() => handleTimeRangePreset('all')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  timeRange === 'all' && !startDate && !endDate
                    ? 'bg-primary text-primary-foreground font-semibold'
                    : 'bg-muted/60 text-muted-foreground hover:text-foreground'
                }`}
              >
                All Time
              </button>
            </div>

            {/* Right: Custom Date Range Pickers */}
            <div className="flex items-center gap-2 text-xs">
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground">From:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value)
                    setTimeRange('all')
                  }}
                  className="px-2 py-1 rounded border border-input bg-background text-foreground text-xs focus:ring-1 focus:ring-primary"
                />
              </div>
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground">To:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value)
                    setTimeRange('all')
                  }}
                  className="px-2 py-1 rounded border border-input bg-background text-foreground text-xs focus:ring-1 focus:ring-primary"
                />
              </div>

              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                >
                  <X className="h-3 w-3" />
                  <span>Reset</span>
                </Button>
              )}
            </div>
          </div>

          {/* Mood Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/40 text-xs">
            <span className="font-semibold text-muted-foreground mr-1">Mood:</span>
            <button
              onClick={() => setSelectedMood(null)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                !selectedMood
                  ? 'bg-foreground text-background font-semibold'
                  : 'bg-muted/60 text-muted-foreground hover:text-foreground'
              }`}
            >
              All Moods ({entries.length})
            </button>
            {Object.entries(MOOD_DEFINITIONS).map(([key, meta]) => {
              const isSelected = selectedMood === key
              return (
                <button
                  key={key}
                  onClick={() => setSelectedMood(isSelected ? null : key)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5 border ${
                    isSelected
                      ? `${meta.badgeClass} ring-2 ring-primary/40 font-semibold`
                      : 'border-border/60 bg-muted/40 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span>{meta.emoji}</span>
                  <span className="capitalize">{meta.label}</span>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Navigation Tabs (Calendar / Trends / History) */}
      <div className="flex items-center justify-between border-b border-border/60">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`flex items-center gap-2 py-2.5 px-4 text-sm font-semibold border-b-2 transition-all ${
              activeTab === 'calendar'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <CalendarIcon className="h-4 w-4" />
            <span>Mood Calendar</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('trends')}
            className={`flex items-center gap-2 py-2.5 px-4 text-sm font-semibold border-b-2 transition-all ${
              activeTab === 'trends'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            <span>Trends & Analytics</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 py-2.5 px-4 text-sm font-semibold border-b-2 transition-all ${
              activeTab === 'history'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>Journal History</span>
            <span className="ml-1 text-xs px-1.5 py-0.2 rounded-full bg-muted font-normal">
              {entries.length}
            </span>
          </button>
        </div>
      </div>

      {/* Tab 1: Mood Calendar */}
      {activeTab === 'calendar' && (
        <MoodCalendar
          entries={entries}
          selectedMoodFilter={selectedMood}
          onSelectDate={(date) => {
            // Optional callback
          }}
        />
      )}

      {/* Tab 2: Mood Trends & Analytics */}
      {activeTab === 'trends' && (
        <MoodTrends
          entries={entries}
          stats={stats}
          dailyTrends={dailyTrends}
          comparison={comparison}
          timeRange={timeRange}
          setTimeRange={handleTimeRangePreset}
        />
      )}

      {/* Tab 3: Journal History & Logs */}
      {activeTab === 'history' && (
        <Card className="shadow-sm">
          <CardHeader className="pb-3 border-b border-border/50">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div>
                <CardTitle className="text-lg font-bold">Complete Journal Records</CardTitle>
                <CardDescription>
                  {entries.length} entries persisted in SQLite database matching active filters
                </CardDescription>
              </div>
              {selectedMood && (
                <span className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                  Filtered by: {selectedMood}
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="py-16 text-center text-sm text-muted-foreground animate-pulse">
                Fetching journal history from database...
              </div>
            ) : entries.length === 0 ? (
              <div className="py-16 text-center text-sm text-muted-foreground space-y-2">
                <BookOpen className="h-8 w-8 mx-auto text-muted-foreground/60" />
                <p className="font-semibold text-foreground">No entries match your filters</p>
                <p className="text-xs">Try resetting your date range or mood filters above.</p>
              </div>
            ) : (
              <div className="divide-y divide-border/60 max-h-[600px] overflow-y-auto">
                {entries.map((item) => {
                  const isExpanded = expandedId === item.id
                  const meta = getMoodMeta(item.mood)
                  const timeStr = item.date.length > 10 ? item.date.slice(11, 19) : ''

                  return (
                    <div
                      key={item.id}
                      className="p-4 hover:bg-muted/30 transition-colors cursor-pointer space-y-2"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-medium border ${meta.badgeClass}`}
                          >
                            <span>{meta.emoji}</span>
                            <span className="capitalize">{meta.label}</span>
                          </span>
                          {item.intensity != null && (
                            <span className="px-2 py-0.5 rounded bg-muted text-[11px] font-medium text-muted-foreground">
                              Intensity: {item.intensity}/10
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <CalendarIcon className="h-3 w-3" />
                            {item.date.slice(0, 10)}
                          </span>
                          {timeStr && (
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {timeStr}
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-sm font-medium text-foreground leading-relaxed line-clamp-2">
                        {item.journal_text || item.summary}
                      </p>

                      {/* Expandable reflection details */}
                      {isExpanded && (
                        <div className="mt-3 pt-3 border-t border-border/50 space-y-2 text-xs">
                          {item.ai_response && (
                            <div className="p-3 rounded-lg bg-primary/5 border border-primary/15 text-foreground space-y-1">
                              <span className="font-semibold text-primary flex items-center gap-1">
                                <Sparkles className="h-3.5 w-3.5" /> NexMind Response:
                              </span>
                              <p className="leading-relaxed whitespace-pre-wrap">{item.ai_response}</p>
                            </div>
                          )}
                          <div className="text-[11px] text-muted-foreground flex justify-between pt-1">
                            <span>Entry ID: #{item.id}</span>
                            {item.topic_name != null && <span>Topic ID: {item.topic_name}</span>}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

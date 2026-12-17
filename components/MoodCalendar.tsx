'use client'

import React, { useState, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, Sparkles, BookOpen } from 'lucide-react'
import { MOOD_DEFINITIONS, getMoodMeta } from '@/utils/moodColors'
import type { JournalEntryItem } from '@/components/Dashboard'

interface MoodCalendarProps {
  entries: JournalEntryItem[]
  selectedMoodFilter?: string | null
  onSelectDate?: (dateStr: string) => void
}

export function MoodCalendar({
  entries,
  selectedMoodFilter,
  onSelectDate,
}: MoodCalendarProps) {
  // Calendar viewed month/year state
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => {
    // Default selected date to today or latest entry date
    const today = new Date()
    const y = today.getFullYear()
    const m = String(today.getMonth() + 1).padStart(2, '0')
    const d = String(today.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  })

  // Normalize entries by day: key is "YYYY-MM-DD"
  const entriesByDay = useMemo(() => {
    const map = new Map<string, JournalEntryItem[]>()
    for (const entry of entries) {
      if (!entry.date) continue
      const dayKey = entry.date.slice(0, 10)
      // If a mood filter is active, only include matching entries
      if (
        selectedMoodFilter &&
        selectedMoodFilter !== 'all' &&
        entry.mood.toLowerCase() !== selectedMoodFilter.toLowerCase()
      ) {
        continue
      }
      if (!map.has(dayKey)) {
        map.set(dayKey, [])
      }
      map.get(dayKey)!.push(entry)
    }
    return map
  }, [entries, selectedMoodFilter])

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()

  const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })

  // Today string for comparison
  const todayStr = useMemo(() => {
    const t = new Date()
    const y = t.getFullYear()
    const m = String(t.getMonth() + 1).padStart(2, '0')
    const d = String(t.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }, [])

  // Month navigation
  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1))
  }

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1))
  }

  const goToToday = () => {
    const now = new Date()
    setCurrentDate(new Date(now.getFullYear(), now.getMonth(), 1))
    setSelectedDateStr(todayStr)
    onSelectDate?.(todayStr)
  }

  // Days in month calculation
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDayWeekday = new Date(year, month, 1).getDay() // 0 = Sunday

  // Days array for calendar grid
  const calendarCells = useMemo(() => {
    const cells: { dateStr: string; dayNum: number; isCurrentMonth: boolean }[] = []

    // Previous month padding days
    const prevMonthDays = new Date(year, month, 0).getDate()
    for (let i = firstDayWeekday - 1; i >= 0; i--) {
      const d = prevMonthDays - i
      const prevM = month === 0 ? 12 : month
      const prevY = month === 0 ? year - 1 : year
      const dateStr = `${prevY}-${String(prevM).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      cells.push({ dateStr, dayNum: d, isCurrentMonth: false })
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      cells.push({ dateStr, dayNum: d, isCurrentMonth: true })
    }

    // Next month padding days to complete 35 or 42 grid cells
    const remaining = (7 - (cells.length % 7)) % 7
    for (let i = 1; i <= remaining; i++) {
      const nextM = month === 11 ? 1 : month + 2
      const nextY = month === 11 ? year + 1 : year
      const dateStr = `${nextY}-${String(nextM).padStart(2, '0')}-${String(i).padStart(2, '0')}`
      cells.push({ dateStr, dayNum: i, isCurrentMonth: false })
    }

    return cells
  }, [year, month, daysInMonth, firstDayWeekday])

  // Entries for the currently selected date
  const selectedEntries = entriesByDay.get(selectedDateStr) || []

  // Handle cell click
  const handleDateClick = (dateStr: string) => {
    setSelectedDateStr(dateStr)
    onSelectDate?.(dateStr)
  }

  const formatSelectedDateHeader = (dateStr: string) => {
    try {
      const [y, m, d] = dateStr.split('-').map(Number)
      const dateObj = new Date(y, m - 1, d)
      return dateObj.toLocaleDateString('default', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    } catch {
      return dateStr
    }
  }

  return (
    <div className="space-y-6">
      {/* Calendar Card + Selected Day Card Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Monthly Calendar View (8 Cols on desktop) */}
        <Card className="lg:col-span-7 xl:col-span-8 shadow-sm">
          <CardHeader className="pb-3 border-b border-border/50">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-xl font-bold flex items-center gap-2">
                  <CalendarIcon className="h-5 w-5 text-primary" />
                  <span>{monthName}</span>
                </CardTitle>
                <CardDescription>
                  Click on any day to explore recorded entries, emotions, and responses
                </CardDescription>
              </div>

              {/* Navigation Controls */}
              <div className="flex items-center gap-1.5 self-end sm:self-auto">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={goToToday}
                  className="text-xs h-8 px-2.5"
                >
                  Today
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={prevMonth}
                  aria-label="Previous month"
                  className="h-8 w-8"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={nextMonth}
                  aria-label="Next month"
                  className="h-8 w-8"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-4">
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted-foreground mb-2">
              <span>Sun</span>
              <span>Mon</span>
              <span>Tue</span>
              <span>Wed</span>
              <span>Thu</span>
              <span>Fri</span>
              <span>Sat</span>
            </div>

            {/* Calendar Days Grid */}
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {calendarCells.map((cell) => {
                const dayEntries = entriesByDay.get(cell.dateStr) || []
                const hasEntries = dayEntries.length > 0
                const isSelected = selectedDateStr === cell.dateStr
                const isToday = todayStr === cell.dateStr

                // Collect distinct moods on this date
                const distinctMoods = Array.from(new Set(dayEntries.map((e) => e.mood.toLowerCase())))
                const dominantMood = distinctMoods[0]
                const dominantMeta = getMoodMeta(dominantMood)

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => handleDateClick(cell.dateStr)}
                    className={`
                      relative flex flex-col items-center justify-between p-1.5 sm:p-2 min-h-[58px] sm:min-h-[72px] rounded-lg border text-left transition-all
                      focus:outline-none focus:ring-2 focus:ring-primary/50
                      ${!cell.isCurrentMonth ? 'opacity-35 bg-muted/20 border-transparent text-muted-foreground' : ''}
                      ${cell.isCurrentMonth && !hasEntries ? 'border-border/50 hover:bg-muted/40 text-foreground' : ''}
                      ${cell.isCurrentMonth && hasEntries ? `${dominantMeta.bgClass} ${dominantMeta.borderClass} hover:brightness-95 dark:hover:brightness-110` : ''}
                      ${isSelected ? 'ring-2 ring-primary border-primary shadow-sm' : ''}
                    `}
                    aria-label={`${cell.dateStr}, ${dayEntries.length} entries`}
                  >
                    {/* Top Row: Day Number & Today indicator */}
                    <div className="w-full flex items-center justify-between text-xs font-medium">
                      <span
                        className={`
                          inline-flex items-center justify-center h-5 w-5 rounded-full text-[11px]
                          ${isToday ? 'bg-primary text-primary-foreground font-bold' : ''}
                        `}
                      >
                        {cell.dayNum}
                      </span>
                      {dayEntries.length > 1 && (
                        <span className="text-[10px] font-semibold px-1 rounded-full bg-background/80 border border-border shadow-2xs">
                          {dayEntries.length}
                        </span>
                      )}
                    </div>

                    {/* Bottom Row: Mood Color Indicators (up to 3 colored dots or dominant emoji) */}
                    <div className="w-full flex items-center justify-center gap-1 mt-1">
                      {hasEntries && (
                        <div className="flex items-center gap-1 overflow-hidden">
                          {distinctMoods.slice(0, 3).map((m, i) => {
                            const meta = getMoodMeta(m)
                            return (
                              <span
                                key={`${cell.dateStr}-${m}-${i}`}
                                className="h-2 w-2 rounded-full shrink-0 shadow-xs"
                                style={{ backgroundColor: meta.hex }}
                                title={`${meta.label} (${meta.emoji})`}
                              />
                            )
                          })}
                          {distinctMoods.length > 3 && (
                            <span className="text-[9px] text-muted-foreground font-bold leading-none">
                              +{distinctMoods.length - 3}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Mood Color Legend */}
            <div className="mt-6 pt-4 border-t border-border/60">
              <div className="text-xs font-semibold text-muted-foreground mb-2.5">
                Mood Palette Legend:
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
                {Object.entries(MOOD_DEFINITIONS).map(([key, meta]) => (
                  <div
                    key={key}
                    className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-muted/40 border border-border/40"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0 shadow-2xs"
                      style={{ backgroundColor: meta.hex }}
                    />
                    <span className="text-sm leading-none">{meta.emoji}</span>
                    <span className="font-medium capitalize text-foreground">{meta.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Selected Date Entries Panel (4-5 cols on desktop) */}
        <Card className="lg:col-span-5 xl:col-span-4 flex flex-col shadow-sm">
          <CardHeader className="pb-3 border-b border-border/50">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold">
                  {formatSelectedDateHeader(selectedDateStr)}
                </CardTitle>
                <CardDescription>
                  {selectedEntries.length === 1
                    ? '1 journal entry recorded'
                    : `${selectedEntries.length} journal entries recorded`}
                </CardDescription>
              </div>
              {selectedEntries.length > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
                  {selectedEntries.length} {selectedEntries.length === 1 ? 'entry' : 'entries'}
                </span>
              )}
            </div>
          </CardHeader>

          <CardContent className="pt-4 flex-1 overflow-y-auto max-h-[560px]">
            {selectedEntries.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-muted-foreground space-y-3">
                <div className="p-3 rounded-full bg-muted/60 text-muted-foreground">
                  <BookOpen className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">No entries for this date</p>
                  <p className="text-xs text-muted-foreground max-w-xs">
                    Select a highlighted date on the calendar with saved moods, or submit a new
                    journal reflection on the home page.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {selectedEntries.map((item, idx) => {
                  const meta = getMoodMeta(item.mood)
                  const timeStr = item.date.length > 10 ? item.date.slice(11, 19) : ''

                  return (
                    <div
                      key={item.id || idx}
                      className="p-3.5 rounded-xl border border-border bg-card hover:bg-muted/30 transition-colors space-y-2.5"
                    >
                      {/* Entry Header: Mood Badge, Intensity, Time */}
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${meta.badgeClass}`}
                        >
                          <span>{meta.emoji}</span>
                          <span className="capitalize">{meta.label}</span>
                        </span>

                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          {item.intensity != null && (
                            <span className="px-1.5 py-0.5 rounded bg-muted font-medium text-[11px]">
                              Intensity: {item.intensity}/10
                            </span>
                          )}
                          {timeStr && (
                            <span className="flex items-center gap-1 font-mono text-[11px]">
                              <Clock className="h-3 w-3" />
                              {timeStr}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* User Journal Text */}
                      <p className="text-sm text-foreground font-normal leading-relaxed whitespace-pre-wrap">
                        {item.journal_text || item.summary}
                      </p>

                      {/* AI Response Block */}
                      {item.ai_response && (
                        <div className="p-2.5 rounded-lg bg-primary/5 border border-primary/15 text-xs text-foreground space-y-1">
                          <div className="flex items-center gap-1 font-semibold text-primary text-[11px]">
                            <Sparkles className="h-3 w-3" />
                            <span>NexMind Reflection</span>
                          </div>
                          <p className="leading-relaxed whitespace-pre-wrap">{item.ai_response}</p>
                        </div>
                      )}

                      <div className="text-[11px] text-muted-foreground flex items-center justify-between pt-1 border-t border-border/40">
                        <span>Entry #{item.id}</span>
                        {item.topic_name != null && <span>Topic: {item.topic_name}</span>}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
export default MoodCalendar


'use client'

import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Send, RotateCcw, AlertCircle, Calendar, Sparkles, BookOpen } from 'lucide-react'
import { emotionEmojis } from '@/utils/parseData'

const BACKEND_URL =
  typeof window !== 'undefined'
    ? (process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://127.0.0.1:8003')
    : 'http://127.0.0.1:8003';

interface HistoryItem {
  id: number
  date: string
  mood: string
  intensity: number
  summary: string
  journal_text: string
  ai_response: string
}

export function JournalInput() {
  const [journalEntry, setJournalEntry] = useState('')
  const [savedEntry, setSavedEntry] = useState('')
  const [response, setResponse] = useState('')
  const [detectedMood, setDetectedMood] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [loadingHistory, setLoadingHistory] = useState(true)

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/history`)
      if (res.ok) {
        const data = await res.json()
        if (data.success && Array.isArray(data.entries)) {
          setHistory(data.entries)
        }
      }
    } catch {
      // Background history fetch failure shouldn't block main UI
    } finally {
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    fetchHistory()
  }, [fetchHistory])

  const handleSubmit = async () => {
    if (!journalEntry.trim()) return

    const entry = journalEntry.trim()
    setSavedEntry(entry)
    setJournalEntry('')
    setResponse('')
    setDetectedMood(null)
    setError('')
    setLoading(true)

    try {
      const res = await fetch(`${BACKEND_URL}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_input: entry }),
      })

      const data = await res.json().catch(() => null)

      if (!res.ok) {
        if (data && typeof data === 'object' && 'error' in data) {
          const help = data.help ? `\n\nSuggestion: ${data.help}` : ''
          const details = data.details ? `\n\nDetails: ${data.details}` : ''
          throw new Error(`${data.error}${help}${details}`)
        }
        throw new Error(`Server returned HTTP ${res.status}: ${res.statusText}`)
      }

      const final =
        data?.final_response?.response ??
        data?.final_response ??
        'No response available.'

      setResponse(final)
      if (data?.mood) {
        setDetectedMood(data.mood)
      }

      // Re-fetch live history so the new entry appears immediately
      fetchHistory()

      // Also persist in local storage as a local cache
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('nexmind_last_response', final)
        window.localStorage.setItem('nexmind_last_entry', entry)
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unexpected error occurred.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setSavedEntry('')
    setResponse('')
    setDetectedMood(null)
    setError('')
    setJournalEntry('')
  }

  const canSubmit = journalEntry.trim().length > 0 && !loading

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6">
      {/* Input Card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium text-muted-foreground">
            What&rsquo;s on your mind today?
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            placeholder="Write about your day, how you're feeling, or anything that's weighing on you..."
            className="min-h-[150px] resize-none text-base leading-relaxed"
            value={journalEntry}
            onChange={(e) => setJournalEntry(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                handleSubmit()
              }
            }}
            disabled={loading}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {journalEntry.length > 0
                ? `${journalEntry.length} characters · Ctrl+Enter to send`
                : 'Press Ctrl+Enter to send'}
            </span>
            <div className="flex gap-2">
              {(savedEntry || response || error) && (
                <Button variant="ghost" size="sm" onClick={handleReset}>
                  <RotateCcw className="h-4 w-4 mr-1.5" />
                  New Entry
                </Button>
              )}
              <Button onClick={handleSubmit} disabled={!canSubmit} size="sm">
                <Send className="h-4 w-4 mr-1.5" />
                {loading ? 'Processing…' : 'Save & Reflect'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Loading Indicator */}
      {loading && (
        <Card className="border-dashed">
          <CardContent className="py-6 text-center">
            <div className="flex items-center justify-center gap-3 text-muted-foreground">
              <span className="animate-pulse text-2xl">🧠</span>
              <span className="text-sm">NexMind is listening and reflecting on your thoughts…</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error State */}
      {error && !loading && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="pt-4 pb-4">
            <div className="flex gap-2">
              <AlertCircle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-destructive mb-1">
                  Could not process entry
                </p>
                <pre className="text-xs text-muted-foreground whitespace-pre-wrap">
                  {error}
                </pre>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Latest Saved Entry Display */}
      {savedEntry && !loading && (
        <Card className="bg-secondary/40">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Your Journal Entry
              </p>
              {detectedMood && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-background font-medium capitalize border">
                  Mood: {emotionEmojis[detectedMood.toLowerCase()] ?? ''} {detectedMood}
                </span>
              )}
            </div>
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{savedEntry}</p>
          </CardContent>
        </Card>
      )}

      {/* AI Response Display */}
      {response && !loading && (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-1.5 mb-2 text-primary font-semibold text-xs uppercase tracking-wide">
              <Sparkles className="h-4 w-4" />
              <span>NexMind Reflection</span>
            </div>
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
              {response}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Recent Journal History Section */}
      <div className="pt-4">
        <div className="flex items-center gap-2 mb-3">
          <BookOpen className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
            Recent Journal History
          </h2>
        </div>

        {loadingHistory ? (
          <p className="text-xs text-muted-foreground animate-pulse">Loading previous entries...</p>
        ) : history.length === 0 ? (
          <p className="text-xs text-muted-foreground">No previous entries saved yet. Your journal will be stored here.</p>
        ) : (
          <div className="space-y-3">
            {history.slice(0, 5).map((item) => (
              <Card key={item.id} className="border-border/60 hover:bg-muted/20 transition-colors">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1 font-mono">
                      <Calendar className="h-3 w-3" />
                      {item.date}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-secondary font-medium capitalize text-foreground">
                      {emotionEmojis[item.mood.toLowerCase()] ?? ''} {item.mood}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    {item.journal_text || item.summary}
                  </p>
                  {item.ai_response && (
                    <div className="text-xs text-muted-foreground bg-muted/30 p-2.5 rounded border border-border/40 mt-1.5 leading-relaxed">
                      <span className="font-semibold text-primary">NexMind: </span>
                      {item.ai_response}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

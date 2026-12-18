/**
 * Plain helpers for the coach's screens. The coach's clock is Türkiye's (UTC+3 all year), so a call opened for
 * "10:00" is 10:00 in Istanbul whatever zone the phone is set to.
 */
import type { ConversationSummary } from '@/types/message'

const TURKEY_OFFSET_MS = 3 * 60 * 60 * 1000

/** "09:30" or "9:30" → minutes after midnight; null for anything that is not a time of day. */
export function minutesOf(clock: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null
}

/**
 * The start times (ISO instants) of back-to-back calls from `from` to `to` on `date`, each `durationMinutes` long; the
 * last one ends by `to`. At most 50, as on the website.
 */
export function slotStarts(date: string, from: string, to: string, durationMinutes: number): string[] {
  const start = minutesOf(from)
  const end = minutesOf(to)
  if (start === null || end === null || durationMinutes <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return []
  const [year, month, day] = date.split('-').map(Number)
  const midnight = Date.UTC(year, month - 1, day) - TURKEY_OFFSET_MS
  const starts: string[] = []
  for (let at = start; at + durationMinutes <= end && starts.length < 50; at += durationMinutes) {
    starts.push(new Date(midnight + at * 60_000).toISOString())
  }
  return starts
}

/** The inbox: threads waiting for the coach's reply first, then the most recent; untouched threads last. */
export function sortThreads(threads: ConversationSummary[]): ConversationSummary[] {
  return [...threads]
    .filter((thread) => thread.lastMessageAt !== null)
    .sort((a, b) => {
      if (a.awaitingReply !== b.awaitingReply) return a.awaitingReply ? -1 : 1
      return (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? '')
    })
}

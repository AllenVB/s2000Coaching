import { describe, expect, it } from 'vitest'

import { minutesOf, slotStarts, sortThreads } from '@/lib/coach'
import type { ConversationSummary } from '@/types/message'

describe('opening call times', () => {
  it('reads times of day', () => {
    expect(minutesOf('09:30')).toBe(570)
    expect(minutesOf('9:05')).toBe(545)
    expect(minutesOf('24:00')).toBeNull()
    expect(minutesOf('nine')).toBeNull()
  })

  it('lays calls back to back in Türkiye time, the last ending by the end', () => {
    expect(slotStarts('2026-12-18', '10:00', '11:30', 30)).toEqual([
      '2026-12-18T07:00:00.000Z',
      '2026-12-18T07:30:00.000Z',
      '2026-12-18T08:00:00.000Z',
    ])
    expect(slotStarts('2026-12-18', '10:00', '10:20', 30)).toEqual([])
    expect(slotStarts('2026-12-18', '10:00', '09:00', 30)).toEqual([])
  })

  it('never opens more than fifty at once', () => {
    expect(slotStarts('2026-12-18', '00:00', '23:59', 10)).toHaveLength(50)
  })
})

describe('inbox order', () => {
  const thread = (memberId: string, awaitingReply: boolean, lastMessageAt: string | null) =>
    ({ memberId, awaitingReply, lastMessageAt }) as ConversationSummary

  it('puts threads waiting for a reply first, then the newest, and leaves out empty ones', () => {
    const sorted = sortThreads([
      thread('a', false, '2026-12-17T10:00:00Z'),
      thread('b', true, '2026-12-10T10:00:00Z'),
      thread('c', false, '2026-12-16T10:00:00Z'),
      thread('d', false, null),
    ])
    expect(sorted.map((entry) => entry.memberId)).toEqual(['b', 'a', 'c'])
  })
})

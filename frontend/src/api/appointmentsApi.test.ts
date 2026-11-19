import { describe, expect, it } from 'vitest'

import { byDay, isWebLink, slotTimes } from '@/api/appointmentsApi'

describe('slotTimes', () => {
  it('fills the window back to back and stops when the next call would run past the end', () => {
    const times = slotTimes('2026-11-19', '10:00', '11:45', 30)
    expect(times).toHaveLength(3)
    expect(times.map((iso) => new Date(iso).toTimeString().slice(0, 5))).toEqual(['10:00', '10:30', '11:00'])
  })

  it('is empty for a missing field or a window shorter than one call', () => {
    expect(slotTimes('', '10:00', '11:00', 30)).toEqual([])
    expect(slotTimes('2026-11-19', '10:00', '10:20', 30)).toEqual([])
  })

  it('never makes more than 50 at once', () => {
    expect(slotTimes('2026-11-19', '00:00', '23:59', 10)).toHaveLength(50)
  })
})

describe('isWebLink', () => {
  it('accepts https addresses only', () => {
    expect(isWebLink('https://meet.google.com/abc-defg-hij')).toBe(true)
    expect(isWebLink("WhatsApp'tan arayacağım")).toBe(false)
    expect(isWebLink('javascript:alert(1)')).toBe(false)
    expect(isWebLink('http://example.com')).toBe(false)
    expect(isWebLink(null)).toBe(false)
  })
})

describe('byDay', () => {
  it('groups consecutive slots of the same day', () => {
    const groups = byDay([
      { startsAt: '2026-11-19T07:00:00Z' },
      { startsAt: '2026-11-19T07:30:00Z' },
      { startsAt: '2026-11-20T07:00:00Z' },
    ])
    expect(groups.map((group) => group.slots.length)).toEqual([2, 1])
  })
})

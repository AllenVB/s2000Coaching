import { describe, expect, it } from 'vitest'

import { monthAverages } from '@/lib/checkInAverages'
import type { CheckIn } from '@/types/checkIn'

const week = (weekStart: string, sleep: number, stress = 2): CheckIn => ({
  id: weekStart,
  weekStart,
  sleep,
  stress,
  energy: 3,
  hunger: 3,
  dietAdherencePercent: null,
  note: null,
  coachReply: null,
  coachRepliedAt: null,
  updatedAt: `${weekStart}T09:00:00Z`,
})

describe('monthAverages', () => {
  it('averages the weeks of the last 30 days to one decimal and leaves older ones out', () => {
    const averages = monthAverages([week('2026-12-28', 5), week('2026-12-21', 4), week('2026-12-02', 4), week('2026-12-01', 1)], '2027-01-01')

    expect(averages?.weeks).toBe(3)
    expect(averages?.scales.find((scale) => scale.key === 'sleep')?.average).toBe(4.3)
    expect(averages?.scales.map((scale) => scale.label)).toEqual(['Uyku', 'Stres', 'Enerji', 'Açlık'])
  })

  it('is empty without a week in the last month', () => {
    expect(monthAverages([week('2026-11-02', 5)], '2027-01-01')).toBeNull()
  })
})

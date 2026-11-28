import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/native', () => ({ isNativeApp: () => false }))

const { dailyTotals } = await import('./stepsSync')

describe('dailyTotals', () => {
  it('turns day buckets into Istanbul dates, rounded, without empty days', () => {
    expect(
      dailyTotals([
        // Midnight in Istanbul is 21:00 UTC the day before.
        { startDate: '2026-11-25T21:00:00.000Z', value: 8421.6 },
        { startDate: '2026-11-26T21:00:00.000Z', value: 0 },
        { startDate: '2026-11-27T21:00:00.000Z', value: 12034 },
      ]),
    ).toEqual([
      { date: '2026-11-26', steps: 8422 },
      { date: '2026-11-28', steps: 12034 },
    ])
  })

  it('adds up two buckets that fall on the same day and caps an impossible total', () => {
    expect(
      dailyTotals([
        { startDate: '2026-11-26T00:00:00.000Z', value: 150_000 },
        { startDate: '2026-11-26T06:00:00.000Z', value: 90_000 },
      ]),
    ).toEqual([{ date: '2026-11-26', steps: 200_000 }])
  })
})

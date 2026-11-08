import { describe, expect, it } from 'vitest'

import { daysBetween, summariseMonth } from './memberMonth'

describe('daysBetween', () => {
  it('counts whole days across month ends and leap days', () => {
    expect(daysBetween('2026-11-01', '2026-11-20')).toBe(19)
    expect(daysBetween('2026-10-31', '2026-11-01')).toBe(1)
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2)
    expect(daysBetween('2026-11-20', '2026-11-20')).toBe(0)
  })
})

describe('summariseMonth', () => {
  const today = '2026-11-20'

  it('counts workout days in the last thirty days against the thirty before', () => {
    const dates = ['2026-11-20', '2026-11-18', '2026-10-22', '2026-10-21', '2026-10-01', '2026-09-15']
    const summary = summariseMonth(dates, [], today)

    expect(summary.workoutDays).toBe(3) // 11-20 (age 0), 11-18 (2), 10-22 (29); 10-21 is age 30 -> previous
    expect(summary.previousWorkoutDays).toBe(2) // 10-21 (30), 10-01 (50); 09-15 is older than 59 days
  })

  it('counts a day once and ignores the future', () => {
    const summary = summariseMonth(['2026-11-19', '2026-11-19', '2026-11-25'], [], today)

    expect(summary.workoutDays).toBe(1)
  })

  it('counts how many of the last four weeks had a workout', () => {
    const dates = ['2026-11-19', '2026-11-05', '2026-10-30'] // ages 1, 15, 21 -> blocks 0, 2, 3
    expect(summariseMonth(dates, [], today).activeWeeks).toBe(3)
    expect(summariseMonth([], [], today).activeWeeks).toBe(0)
  })

  it('reports the weight change between the first and last weigh-in of the month', () => {
    const weighIns = [
      { measuredOn: '2026-11-18', weightKg: 79.2 },
      { measuredOn: '2026-10-25', weightKg: 80.4 },
      { measuredOn: '2026-08-01', weightKg: 90 }, // outside the window
    ]
    expect(summariseMonth([], weighIns, today).weightChangeKg).toBe(-1.2)
  })

  it('has no weight change from fewer than two weigh-ins', () => {
    expect(summariseMonth([], [{ measuredOn: '2026-11-18', weightKg: 79 }], today).weightChangeKg).toBeNull()
    expect(summariseMonth([], [], today).weightChangeKg).toBeNull()
  })
})

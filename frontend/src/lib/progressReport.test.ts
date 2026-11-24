import { describe, expect, it } from 'vitest'

import { buildProgressReport } from '@/lib/progressReport'
import type { Measurement } from '@/types/measurement'
import type { WorkoutLog } from '@/types/training'

const TODAY = '2026-11-24'

function measurement(measuredOn: string, weightKg: number, waistCm: number | null = null): Measurement {
  return { id: measuredOn, measuredOn, weightKg, waistCm, chestCm: null, hipCm: null, armCm: null, thighCm: null, note: null, updatedAt: measuredOn }
}

function workout(performedOn: string, sets: [string, number | null, number][]): WorkoutLog {
  return {
    id: performedOn,
    dayId: 'd',
    dayName: 'Push',
    performedOn,
    note: null,
    sets: sets.map(([exerciseName, weightKg, reps], index) => ({ planExerciseId: exerciseName, exerciseName, setNumber: index + 1, reps, weightKg, rpe: null })),
  }
}

describe('buildProgressReport', () => {
  it('measures change from the last weigh-in before the period to the last inside it', () => {
    const report = buildProgressReport({
      memberName: 'Ayşe',
      today: TODAY,
      measurements: [measurement('2026-10-10', 66, 80), measurement('2026-11-01', 65.2, 79), measurement('2026-11-20', 64.1, 77.5)],
      workouts: [],
      checkIns: [],
      moods: [],
    })
    expect(report.from).toBe('2026-10-26')
    expect(report.measurements).toEqual([
      { label: 'Kilo', unit: 'kg', start: 66, end: 64.1, change: -1.9 },
      { label: 'Bel', unit: 'cm', start: 80, end: 77.5, change: -2.5 },
    ])
  })

  it('counts training days, sets and volume, and finds the lifts that went up', () => {
    const report = buildProgressReport({
      memberName: 'Ayşe',
      today: TODAY,
      measurements: [],
      workouts: [
        workout('2026-11-02', [['Squat', 60, 8], ['Squat', 65, 6], ['Bench', 40, 8]]),
        workout('2026-11-09', [['Squat', 70, 5], ['Bench', 40, 10], ['Plank', null, 60]]),
        workout('2026-11-23', [['Squat', 72.5, 5]]),
        workout('2026-10-10', [['Squat', 50, 8]]), // the thirty days before
      ],
      checkIns: [],
      moods: [],
    })
    expect(report.workouts).toEqual({ days: 3, previousDays: 1, activeWeeks: 3, sets: 7, volumeKg: Math.round(60 * 8 + 65 * 6 + 40 * 8 + 70 * 5 + 40 * 10 + 72.5 * 5) })
    expect(report.lifts).toEqual([
      { exercise: 'Squat', firstKg: 65, bestKg: 72.5, sessions: 3 },
      { exercise: 'Bench', firstKg: 40, bestKg: 40, sessions: 2 },
    ])
  })

  it('averages check-ins and daily moods inside the period only', () => {
    const report = buildProgressReport({
      memberName: 'Ayşe',
      today: TODAY,
      measurements: [],
      workouts: [],
      checkIns: [
        { id: '1', weekStart: '2026-11-17', sleep: 4, stress: 2, energy: 4, hunger: 3, dietAdherencePercent: 90, note: null, coachReply: null, coachRepliedAt: null, updatedAt: '' },
        { id: '2', weekStart: '2026-11-10', sleep: 3, stress: 3, energy: 3, hunger: 3, dietAdherencePercent: null, note: null, coachReply: null, coachRepliedAt: null, updatedAt: '' },
        { id: '3', weekStart: '2026-09-01', sleep: 1, stress: 5, energy: 1, hunger: 5, dietAdherencePercent: 10, note: null, coachReply: null, coachRepliedAt: null, updatedAt: '' },
      ],
      moods: [
        { day: '2026-11-23', energy: 4, sleep: 3, motivation: 5 },
        { day: '2026-11-20', energy: 3, sleep: 3, motivation: 4 },
        { day: '2026-09-20', energy: 1, sleep: 1, motivation: 1 },
      ],
    })
    expect(report.checkIns).toEqual({ count: 2, sleep: 3.5, stress: 2.5, energy: 3.5, hunger: 3, adherence: 90 })
    expect(report.mood).toEqual({ answers: 2, energy: 3.5, sleep: 3, motivation: 4.5 })
  })

  it('is empty but valid for a member who logged nothing', () => {
    const report = buildProgressReport({ memberName: 'Ayşe', today: TODAY, measurements: [], workouts: [], checkIns: [], moods: [] })
    expect(report.measurements).toEqual([])
    expect(report.workouts.days).toBe(0)
    expect(report.checkIns.sleep).toBeNull()
    expect(report.mood.answers).toBe(0)
  })
})

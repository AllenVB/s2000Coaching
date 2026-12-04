import { describe, expect, it } from 'vitest'

import { bestSetIndex, oneRepMax, progressRecords } from '@/lib/bestSet'
import type { WorkoutLog } from '@/types/training'

function log(performedOn: string, sets: [string, number, number | null][]): WorkoutLog {
  return {
    id: performedOn,
    dayId: 'd',
    dayName: 'Gün',
    performedOn,
    note: null,
    sets: sets.map(([exerciseName, reps, weightKg], index) => ({ planExerciseId: exerciseName, exerciseName, setNumber: index + 1, reps, weightKg, rpe: null })),
  } as WorkoutLog
}

describe('estimating a one-rep max', () => {
  it('uses Epley, and the weight itself for a single', () => {
    expect(oneRepMax({ reps: 10, weightKg: 10 })).toBe(13.3)
    expect(oneRepMax({ reps: 6, weightKg: 20 })).toBe(24)
    expect(oneRepMax({ reps: 1, weightKg: 100 })).toBe(100)
  })

  it('cannot rate a set without a weight or with more than twelve reps', () => {
    expect(oneRepMax({ reps: 10, weightKg: null })).toBeNull()
    expect(oneRepMax({ reps: 13, weightKg: 40 })).toBeNull()
    expect(oneRepMax({ reps: 0, weightKg: 40 })).toBeNull()
  })
})

describe('the best set', () => {
  it('keeps 20 kg × 6 over 10 kg × 10', () => {
    expect(bestSetIndex([{ reps: 10, weightKg: 10 }, { reps: 6, weightKg: 20 }])).toBe(1)
  })

  it('takes the earlier of two equal sets and none when nothing can be rated', () => {
    expect(bestSetIndex([{ reps: 5, weightKg: 50 }, { reps: 5, weightKg: 50 }])).toBe(0)
    expect(bestSetIndex([{ reps: 20, weightKg: 10 }])).toBeNull()
  })
})

describe('the progress record', () => {
  const logs = [
    log('2026-11-10', [['Bench Press', 10, 60], ['Bench Press', 8, 70], ['Squat', 5, 100]]),
    log('2026-11-17', [['Bench Press', 10, 60], ['Bench Press', 6, 75]]),
    log('2026-11-24', [['bench press', 8, 70], ['Squat', 5, 105], ['Plank', 60, null]]),
  ]
  const records = progressRecords(logs)
  const bench = records.find((entry) => entry.name === 'Bench Press')!

  it('keeps one set per exercise per workout, matching names however they are cased', () => {
    expect(bench.sessions.map((session) => [session.on, session.weightKg, session.reps])).toEqual([
      ['2026-11-10', 70, 8],
      ['2026-11-17', 75, 6],
      ['2026-11-24', 70, 8],
    ])
  })

  it('marks a record only when it beats everything before, and never the first session', () => {
    expect(bench.sessions.map((session) => session.record)).toEqual([false, true, false])
  })

  it('gives the change since the session before', () => {
    expect(bench.sessions.map((session) => session.change)).toEqual([null, 1.3, -1.3])
  })

  it('leaves out exercises that cannot be rated and puts the latest first', () => {
    expect(records.some((entry) => entry.name === 'Plank')).toBe(false)
    expect(records[0].sessions[records[0].sessions.length - 1].on).toBe('2026-11-24')
  })
})

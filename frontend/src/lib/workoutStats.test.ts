import { describe, expect, it } from 'vitest'

import { exercisesOf, monthsBefore, previousSets, recentLogs, setText, suggestedDayId } from '@/lib/workoutStats'
import type { WorkoutLog } from '@/types/training'

function log(id: string, performedOn: string, sets: WorkoutLog['sets'] = []): WorkoutLog {
  return { id, dayId: 'd', dayName: 'Push', performedOn, note: null, sets }
}

describe('recent workout history', () => {
  it('counts three calendar months back, keeping the day where the month allows', () => {
    expect(monthsBefore('2026-11-25', 3)).toBe('2026-08-25')
    expect(monthsBefore('2026-05-31', 3)).toBe('2026-02-28')
    expect(monthsBefore('2026-02-15', 3)).toBe('2025-11-15')
  })

  it('keeps the last three months, newest first, and nothing from the future', () => {
    const logs = [log('old', '2026-08-25'), log('a', '2026-08-26'), log('b', '2026-11-25'), log('c', '2026-10-01'), log('later', '2026-11-26')]
    expect(recentLogs(logs, '2026-11-25').map((entry) => entry.id)).toEqual(['b', 'c', 'a'])
  })

  it('reads a session back exercise by exercise, sets in order', () => {
    const session = log('s', '2026-11-25', [
      { planExerciseId: 'sq', exerciseName: 'Squat', setNumber: 2, reps: 10, weightKg: 62.5, rpe: null },
      { planExerciseId: 'sq', exerciseName: 'Squat', setNumber: 1, reps: 12, weightKg: 60, rpe: null },
      { planExerciseId: 'pu', exerciseName: 'Pull-up', setNumber: 1, reps: 8, weightKg: null, rpe: null },
    ])
    expect(exercisesOf(session)).toEqual([
      { name: 'Squat', sets: [{ reps: 12, weightKg: 60 }, { reps: 10, weightKg: 62.5 }] },
      { name: 'Pull-up', sets: [{ reps: 8, weightKg: null }] },
    ])
    expect(exercisesOf(session).flatMap((exercise) => exercise.sets.map(setText))).toEqual(['12 × 60 kg', '10 × 62,5 kg', '8 tekrar'])
  })
})

describe('previousSets', () => {
  const set = (planExerciseId: string, exerciseName: string, setNumber: number, reps: number, weightKg: number | null) => ({
    planExerciseId,
    exerciseName,
    setNumber,
    reps,
    weightKg,
    rpe: null,
  })
  const logs = [
    log('old', '2026-11-10', [set('sq', 'Squat', 1, 10, 55)]),
    log('last', '2026-11-18', [set('sq', 'Squat', 2, 10, 62.5), set('sq', 'Squat', 1, 12, 60)]),
    log('same-day', '2026-11-25', [set('sq', 'Squat', 1, 8, 70)]),
    log('new-plan', '2026-11-20', [set('bp-old', 'Bench Press', 1, 8, 50)]),
  ]

  it('finds the newest earlier session for the line, sets in order, never the day being entered', () => {
    expect(previousSets(logs, { planExerciseId: 'sq', name: 'Squat' }, '2026-11-25')).toEqual({
      performedOn: '2026-11-18',
      sets: [
        { setNumber: 1, reps: 12, weightKg: 60 },
        { setNumber: 2, reps: 10, weightKg: 62.5 },
      ],
    })
    expect(previousSets(logs, { planExerciseId: 'sq', name: 'Squat' }, '2026-11-15')?.performedOn).toBe('2026-11-10')
  })

  it('falls back to the exercise name when a new programme gave it a new line', () => {
    expect(previousSets(logs, { planExerciseId: 'bp-new', name: 'bench press' }, '2026-11-25')?.sets).toEqual([
      { setNumber: 1, reps: 8, weightKg: 50 },
    ])
    expect(previousSets(logs, { planExerciseId: 'x', name: 'Deadlift' }, '2026-11-25')).toBeNull()
  })
})

describe('the day the "+" opens on', () => {
  const on = (dayId: string, performedOn: string): WorkoutLog => ({ ...log(dayId + performedOn, performedOn), dayId })

  it('starts with the first day when nothing is logged yet', () => {
    expect(suggestedDayId(['a', 'b', 'c'], [], '2026-12-03')).toBe('a')
    expect(suggestedDayId([], [], '2026-12-03')).toBeNull()
  })

  it('opens the day already logged on that date', () => {
    expect(suggestedDayId(['a', 'b', 'c'], [on('b', '2026-12-03'), on('c', '2026-12-02')], '2026-12-03')).toBe('b')
  })

  it('moves on to the day after the last one logged, wrapping round', () => {
    expect(suggestedDayId(['a', 'b', 'c'], [on('a', '2026-11-30'), on('b', '2026-12-01')], '2026-12-03')).toBe('c')
    expect(suggestedDayId(['a', 'b', 'c'], [on('c', '2026-12-01')], '2026-12-03')).toBe('a')
  })

  it('ignores days of an older plan and later dates', () => {
    expect(suggestedDayId(['a', 'b'], [on('old', '2026-12-02'), on('b', '2026-12-05'), on('a', '2026-11-20')], '2026-12-03')).toBe('b')
  })
})

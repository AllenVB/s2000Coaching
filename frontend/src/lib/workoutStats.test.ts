import { describe, expect, it } from 'vitest'

import { exercisesOf, monthsBefore, recentLogs, setText } from '@/lib/workoutStats'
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

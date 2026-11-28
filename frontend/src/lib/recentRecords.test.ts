import { describe, expect, it } from 'vitest'

import { caloriesOf, lastDays, moodAverage, recentNutrition, recentWorkouts } from './recentRecords'
import type { Intake } from '@/types/intake'
import type { WorkoutLog } from '@/types/training'

const intake = (consumedOn: string, extra: Partial<Intake> = {}): Intake => ({
  id: consumedOn,
  consumedOn,
  calories: 2000,
  proteinG: null,
  carbsG: null,
  fatG: null,
  sodiumMg: null,
  note: null,
  updatedAt: '',
  waterLiters: null,
  dayType: null,
  ...extra,
})

describe('recent records', () => {
  it('lists the last days newest first', () => {
    expect(lastDays('2026-11-28', 3)).toEqual(['2026-11-28', '2026-11-27', '2026-11-26'])
    expect(lastDays('2026-03-01', 2)).toEqual(['2026-03-01', '2026-02-28'])
  })

  it('counts exercises and sets of the newest sessions', () => {
    const log = (id: string, performedOn: string, exercises: string[]): WorkoutLog => ({
      id,
      dayId: 'd',
      dayName: 'Push',
      performedOn,
      note: null,
      sets: exercises.map((planExerciseId) => ({ planExerciseId, reps: 10, weightKg: 50 }) as WorkoutLog['sets'][number]),
      coachReaction: id === 'b' ? '🔥' : null,
    })
    const rows = recentWorkouts([log('a', '2026-11-20', ['x']), log('b', '2026-11-27', ['x', 'x', 'y']), log('c', '2026-11-25', ['z'])], 2)
    expect(rows.map((row) => row.id)).toEqual(['b', 'c'])
    expect(rows[0]).toMatchObject({ exercises: 2, sets: 3, reaction: '🔥' })
  })

  it('takes calories from the macros when they are written', () => {
    expect(caloriesOf(intake('2026-11-28', { proteinG: 150, carbsG: 250, fatG: 70 }))).toBe(2230)
    expect(caloriesOf(intake('2026-11-28'))).toBe(2000)
  })

  it('shows the days with an entry or a meal photo, with how many meals', () => {
    const rows = recentNutrition(
      '2026-11-28',
      [intake('2026-11-27', { waterLiters: 3 }), intake('2026-11-10')],
      ['2026-11-28', '2026-11-28', '2026-11-27'],
    )
    expect(rows).toEqual([
      { date: '2026-11-28', calories: null, waterLiters: null, meals: 2 },
      { date: '2026-11-27', calories: 2000, waterLiters: 3, meals: 1 },
    ])
  })

  it('averages a mood score over the answered days only', () => {
    const moods = [
      { day: '2026-11-28', energy: 4, sleep: 2, motivation: 5 },
      { day: '2026-11-26', energy: 2, sleep: 4, motivation: 5 },
      { day: '2026-11-01', energy: 1, sleep: 1, motivation: 1 },
    ]
    const week = lastDays('2026-11-28', 7)
    expect(moodAverage(moods, week, 'energy')).toBe(3)
    expect(moodAverage(moods, ['2026-11-27'], 'sleep')).toBeNull()
  })
})

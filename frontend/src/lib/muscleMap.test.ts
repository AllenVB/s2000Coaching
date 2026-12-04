import { describe, expect, it } from 'vitest'

import {
  heatLevel,
  loggedLoad,
  musclesOf,
  normalizeName,
  planExercisesById,
  plannedLoad,
  rankedMuscles,
} from '@/lib/muscleMap'
import type { Exercise, MuscleGroup, PlanExercise, TrainingPlan, WorkoutLog } from '@/types/training'

function exercise(id: string, name: string, group: MuscleGroup | null, setCount = 3, setTypes?: PlanExercise['setTypes']): PlanExercise {
  const catalogue: Exercise = { id: 'x' + id, name, muscleGroup: group, videoUrl: null, video: null, note: null, hasImage: false, imageUpdatedAt: null }
  return { id, exercise: catalogue, displayOrder: 0, setCount, reps: '10', setTypes } as PlanExercise
}

function plan(...exercises: PlanExercise[]): TrainingPlan {
  return {
    id: 'p',
    name: 'Plan',
    note: null,
    template: false,
    active: true,
    updatedAt: '2026-12-01',
    days: [{ id: 'd', dayOrder: 1, name: 'Gün 1', note: null, lastPerformedOn: null, exercises }],
  }
}

function log(performedOn: string, sets: [string, string, number][]): WorkoutLog {
  return {
    id: performedOn,
    dayId: 'd',
    dayName: 'Gün 1',
    performedOn,
    note: null,
    sets: sets.map(([planExerciseId, exerciseName, setNumber]) => ({ planExerciseId, exerciseName, setNumber, reps: 10, weightKg: 50, rpe: null })),
  }
}

describe('reading an exercise name', () => {
  it('ignores Turkish letters, case and punctuation', () => {
    expect(normalizeName('Göğüs Presi (Dambıl)')).toBe('gogus presi dambil')
  })

  it('tells the narrow names from the broad ones', () => {
    expect(musclesOf('Lying Leg Curl', 'BACAK')).toEqual({ hamstrings: 1, calves: 0.25 })
    expect(musclesOf('Barbell Curl', 'KOL').biceps).toBe(1)
    expect(musclesOf('Close Grip Bench Press', 'GOGUS').triceps).toBe(1)
    expect(musclesOf('Bench Press', 'GOGUS').chest).toBe(1)
    expect(musclesOf('Romanian Deadlift', 'BACAK').hamstrings).toBe(1)
    expect(musclesOf('Deadlift', 'SIRT').glutes).toBe(0.8)
    expect(musclesOf('Incline Dumbbell Curl', 'KOL').biceps).toBe(1)
    expect(musclesOf('Incline Dumbbell Press', null).chest).toBe(1)
    expect(musclesOf('Face Pull', 'OMUZ').rearDelts).toBe(1)
  })

  it('knows the Turkish names coaches use', () => {
    expect(musclesOf('Barfiks', null).lats).toBe(1)
    expect(musclesOf('Lateral Raise', 'OMUZ').sideDelts).toBe(1)
    expect(musclesOf('Seated Cable Row', 'SIRT').upperBack).toBe(1)
    expect(musclesOf('Arka Kol Pushdown', null).triceps).toBe(1)
    expect(musclesOf('Bacak Presi', null).quadriceps).toBe(1)
    expect(musclesOf('Şınav', null).chest).toBe(1)
    expect(musclesOf('Mekik', null).abs).toBe(1)
    expect(musclesOf('Kalf Raise', null).calves).toBe(1)
  })

  it('falls back on the group, and a bare press on the group too', () => {
    expect(musclesOf('Makine 3', 'GOGUS').chest).toBe(1)
    expect(musclesOf('Dumbbell Press', 'GOGUS').chest).toBe(1)
    expect(musclesOf('Dumbbell Press', null).frontDelts).toBe(1)
    expect(musclesOf('Bilinmeyen hareket', null)).toEqual({})
  })

  it('keeps cardio off the map', () => {
    expect(musclesOf('Bisiklet crunch', 'KARDIYO')).toEqual({})
  })
})

describe('the load on each muscle', () => {
  it('adds up a week of the plan, leaving warm-up sets out', () => {
    const load = plannedLoad(plan(exercise('a', 'Bench Press', 'GOGUS', 4, ['ISINMA', 'NORMAL', 'NORMAL', 'TUKENIS']), exercise('b', 'Leg Curl', 'BACAK', 3)))
    expect(load.chest).toBe(3)
    expect(load.triceps).toBe(1.5)
    expect(load.hamstrings).toBe(3)
  })

  it('counts the logged sets of the chosen days, by their plan exercise or by name', () => {
    const current = plan(exercise('a', 'Bench Press', 'GOGUS', 3, ['ISINMA', 'NORMAL', 'NORMAL']))
    const logs = [
      log('2026-12-03', [['a', 'Bench Press', 1], ['a', 'Bench Press', 2], ['a', 'Bench Press', 3]]),
      log('2026-12-02', [['old', 'Barbell Curl', 1], ['old', 'Barbell Curl', 2]]),
      log('2026-11-20', [['a', 'Bench Press', 2]]),
    ]
    const load = loggedLoad(logs, planExercisesById([current]), '2026-11-27', '2026-12-03')
    expect(load.chest).toBe(2)
    expect(load.biceps).toBe(2)
    expect(load.forearm).toBeCloseTo(0.8)
  })

  it('grades each muscle against the hardest-worked one', () => {
    expect(heatLevel(undefined, 10)).toBe(0)
    expect(heatLevel(1, 10)).toBe(1)
    expect(heatLevel(3, 10)).toBe(2)
    expect(heatLevel(5, 10)).toBe(3)
    expect(heatLevel(7, 10)).toBe(4)
    expect(heatLevel(10, 10)).toBe(5)
  })

  it('lists the worked muscles hardest first, to the half set', () => {
    expect(rankedMuscles({ chest: 3, triceps: 1.24, biceps: 0 })).toEqual([
      { muscle: 'chest', sets: 3 },
      { muscle: 'triceps', sets: 1 },
    ])
  })
})

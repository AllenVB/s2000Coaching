import { describe, expect, it } from 'vitest'

import { activityInput, copyWeights, intakeInput, macroCalories, seedCells, wholeOrNull, workoutInput, type IntakeForm } from '@/lib/logs'
import type { PlanDay, PlanExercise, WorkoutLog } from '@/types/training'

function planExercise(id: string, name: string, setCount: number): PlanExercise {
  return {
    id,
    exercise: { id: `x-${id}`, name },
    displayOrder: 0,
    setCount,
    reps: '8-12',
    targetWeightKg: null,
    restSeconds: null,
    note: null,
    lastPerformed: [],
  } as unknown as PlanExercise
}

const day: PlanDay = {
  id: 'd1',
  dayOrder: 0,
  name: 'Push',
  note: null,
  lastPerformedOn: null,
  exercises: [planExercise('a', 'Bench Press', 3), planExercise('b', 'Fly', 2)],
}

describe('workout entry', () => {
  it('opens empty, or with the saved session of that date', () => {
    expect(seedCells(day, undefined).a).toEqual([
      { reps: '', weightKg: '' },
      { reps: '', weightKg: '' },
      { reps: '', weightKg: '' },
    ])
    const saved = {
      sets: [{ planExerciseId: 'a', exerciseName: 'Bench Press', setNumber: 2, reps: 8, weightKg: 62.5, rpe: null }],
    } as WorkoutLog
    expect(seedCells(day, saved).a[1]).toEqual({ reps: '8', weightKg: '62,5' })
  })

  it('copies last time into the empty weight boxes only', () => {
    const cells = [
      { reps: '', weightKg: '' },
      { reps: '', weightKg: '70' },
    ]
    expect(copyWeights(cells, [60.5, 65])).toEqual([
      { reps: '', weightKg: '60,5' },
      { reps: '', weightKg: '70' },
    ])
  })

  it('sends only the sets that were done, with a decimal comma read as a point', () => {
    const cells = seedCells(day, undefined)
    cells.a[0] = { reps: '10', weightKg: '62,5' }
    cells.b[1] = { reps: '12', weightKg: '' }
    const result = workoutInput(day, cells, '2026-12-17', null)
    expect(result).toEqual({
      input: {
        dayId: 'd1',
        performedOn: '2026-12-17',
        note: null,
        sets: [
          { planExerciseId: 'a', setNumber: 1, reps: 10, weightKg: 62.5 },
          { planExerciseId: 'b', setNumber: 2, reps: 12, weightKg: null },
        ],
      },
    })
  })

  it('names the set that is wrong, and refuses an empty session', () => {
    const cells = seedCells(day, undefined)
    cells.b[0] = { reps: '8,5', weightKg: '' }
    expect(workoutInput(day, cells, '2026-12-17', null)).toEqual({ error: 'Fly 1. set için geçerli bir tekrar sayısı (ve kilo) yaz.' })
    expect(workoutInput(day, seedCells(day, undefined), '2026-12-17', null)).toEqual({ error: 'En az bir setin tekrar sayısını yaz.' })
  })
})

describe('food entry', () => {
  const form: IntakeForm = { dayType: 'ANTRENMAN', calories: '2400', carbs: '250', fat: '70', protein: '180,4', water: '3,5' }

  it('works calories out of the macros', () => {
    expect(macroCalories('250', '70', '180')).toBe(250 * 4 + 70 * 9 + 180 * 4)
    expect(macroCalories('', '', '')).toBeNull()
  })

  it('rounds grams and keeps the water as typed', () => {
    expect(intakeInput(form, '2026-12-17')).toEqual({
      input: { consumedOn: '2026-12-17', calories: 2400, carbsG: 250, fatG: 70, proteinG: 180, waterLiters: 3.5, dayType: 'ANTRENMAN' },
    })
  })

  it('needs the day type and the calories, and keeps water under 20 L', () => {
    expect(intakeInput({ ...form, dayType: '' }, '2026-12-17')).toHaveProperty('error')
    expect(intakeInput({ ...form, calories: '' }, '2026-12-17')).toHaveProperty('error')
    expect(intakeInput({ ...form, water: '25' }, '2026-12-17')).toHaveProperty('error')
    expect(intakeInput({ ...form, fat: 'çok' }, '2026-12-17')).toHaveProperty('error')
  })
})

describe('steps and cardio entry', () => {
  it('reads thousands dots and refuses fractions', () => {
    expect(wholeOrNull('12.500', 200_000)).toBe(12500)
    expect(wholeOrNull('', 10)).toBeNull()
    expect(wholeOrNull('2,5', 10)).toBe('invalid')
  })

  it('needs one of the two', () => {
    expect(activityInput('8000', '', '2026-12-17')).toEqual({ input: { performedOn: '2026-12-17', steps: 8000, cardioMinutes: null } })
    expect(activityInput('', '', '2026-12-17')).toHaveProperty('error')
    expect(activityInput('', '2000', '2026-12-17')).toHaveProperty('error')
  })
})

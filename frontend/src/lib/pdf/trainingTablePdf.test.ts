import { describe, expect, it } from 'vitest'

import { columnsFor, dayTitle, repsText, rowsOf } from '@/lib/pdf/trainingTablePdf'
import type { PlanExercise } from '@/types/training'

function exercise(id: string, name: string, fields: Partial<PlanExercise> = {}): PlanExercise {
  return {
    id,
    exercise: { id: 'x' + id, name },
    setCount: 3,
    reps: '8-12',
    targetWeightKg: null,
    restSeconds: null,
    note: null,
    displayOrder: 0,
    ...fields,
  } as PlanExercise
}

describe('the training table', () => {
  it('writes one figure when every set has the same reps', () => {
    expect(repsText(exercise('a', 'Squat', { setReps: ['10', '10', '10'] }))).toBe('10')
    expect(repsText(exercise('a', 'Squat', { setReps: [] }))).toBe('8-12')
  })

  it('writes each set’s reps in order when they differ, naming marked kinds', () => {
    expect(repsText(exercise('a', 'Squat', { setReps: ['15', '8', '6'] }))).toBe('15 · 8 · 6')
    expect(repsText(exercise('a', 'Squat', { setReps: ['15', '8'], setTypes: ['ISINMA', 'NORMAL'] }))).toBe('15 (ısınma) · 8')
  })

  it('lists a day’s exercises in the plan’s order with set counts and superset marks', () => {
    const rows = rowsOf([
      exercise('b', 'Lateral Raise', { displayOrder: 2, setReps: ['12', '12'] }),
      exercise('a', 'Shoulder Press', { displayOrder: 1, setReps: ['10', '10', '10'], supersetWithNext: true }),
    ])
    expect(rows.map((row) => [row.name, row.sets, row.reps, row.tag])).toEqual([
      ['Shoulder Press', 3, '10', 'A1'],
      ['Lateral Raise', 2, '12', 'A2'],
    ])
  })

  it('puts three or four days side by side', () => {
    expect([1, 3, 4, 5, 6, 7].map(columnsFor)).toEqual([3, 3, 4, 3, 3, 4])
  })

  it('leaves out a day name that only repeats its number', () => {
    expect(dayTitle('Gün 2')).toBe('')
    expect(dayTitle('3. Gün')).toBe('')
    expect(dayTitle('Göğüs • Biceps')).toBe('Göğüs • Biceps')
  })
})

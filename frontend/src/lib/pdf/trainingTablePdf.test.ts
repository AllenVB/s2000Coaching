import { describe, expect, it } from 'vitest'

import { chipsOf, dayTitle, detailsOf, rowsOf } from '@/lib/pdf/trainingTablePdf'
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
  it('makes one box per set, naming marked kinds', () => {
    expect(chipsOf(exercise('a', 'Squat', { setReps: ['15', '8', '6'] })).map((chip) => [chip.label, chip.reps])).toEqual([
      ['1. SET', '15'],
      ['2. SET', '8'],
      ['3. SET', '6'],
    ])
    expect(chipsOf(exercise('a', 'Squat', { setReps: ['15', '8'], setTypes: ['ISINMA', 'NORMAL'] })).map((chip) => [chip.label, chip.marked])).toEqual([
      ['ISINMA', true],
      ['2. SET', false],
    ])
  })

  it('repeats the reps for each set of an exercise written the older way', () => {
    expect(chipsOf(exercise('a', 'Squat', { setReps: [], setCount: 3, reps: '8-12' })).map((chip) => chip.reps)).toEqual(['8-12', '8-12', '8-12'])
  })

  it('lists a day’s exercises in the plan’s order with set counts and superset marks', () => {
    const rows = rowsOf([
      exercise('b', 'Lateral Raise', { displayOrder: 2, setReps: ['12', '12'] }),
      exercise('a', 'Shoulder Press', { displayOrder: 1, setReps: ['10', '10', '10'], supersetWithNext: true }),
    ])
    expect(rows.map((row) => [row.name, row.sets, row.chips.length, row.tag])).toEqual([
      ['Shoulder Press', 3, 3, 'A1'],
      ['Lateral Raise', 2, 2, 'A2'],
    ])
  })

  it('explains an exercise on its right: rest, target weight, weight percents, then the coach’s note', () => {
    expect(detailsOf(exercise('a', 'Squat'))).toEqual([])
    expect(
      detailsOf(exercise('a', 'Squat', { restSeconds: 90, targetWeightKg: 40, setWeightPercents: [70, 75], note: 'Yavaş in' })),
    ).toEqual([
      { label: 'Dinlenme', text: '1 dk 30 sn' },
      { label: 'Hedef', text: '40 kg' },
      { label: 'Ağırlık', text: '%70 · %75' },
      { label: 'Not', text: 'Yavaş in' },
    ])
  })

  it('leaves out a day name that only repeats its number', () => {
    expect(dayTitle('Gün 2')).toBe('')
    expect(dayTitle('3. Gün')).toBe('')
    expect(dayTitle('Göğüs • Biceps')).toBe('Göğüs • Biceps')
  })
})

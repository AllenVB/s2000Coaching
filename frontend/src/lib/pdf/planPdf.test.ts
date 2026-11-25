import { describe, expect, it } from 'vitest'

import { chipsOf, restText } from '@/lib/pdf/planPdf'
import type { PlanExercise } from '@/types/training'

function exercise(fields: Partial<PlanExercise>): PlanExercise {
  return {
    id: 'pe',
    exercise: { id: 'e', name: 'Squat' },
    setCount: 3,
    reps: '8-12',
    targetWeightKg: null,
    restSeconds: null,
    note: null,
    displayOrder: 0,
    ...fields,
  } as PlanExercise
}

describe('plan PDF set pills', () => {
  it('folds identical working sets into one pill', () => {
    expect(chipsOf(exercise({ setReps: ['10', '10', '10', '10'] }))).toEqual([{ lead: '4 set ×', main: '10' }])
  })

  it('keeps a pill per set, with its kind, once any set is marked', () => {
    expect(chipsOf(exercise({ setReps: ['15', '8', '6'], setTypes: ['ISINMA', 'NORMAL', 'TUKENIS'] }))).toEqual([
      { main: '15', kind: 'ısınma' },
      { main: '8', kind: undefined },
      { main: '6', kind: 'tükeniş' },
    ])
  })

  it('shows an exercise written the older way as it was', () => {
    expect(chipsOf(exercise({ setReps: [] }))).toEqual([{ lead: '3 set ×', main: '8-12' }])
  })

  it('writes the rest in minutes where it reads better', () => {
    expect([45, 60, 90, 120, 150].map(restText)).toEqual(['45 sn', '1 dk', '1 dk 30 sn', '2 dk', '2 dk 30 sn'])
  })
})

import { describe, expect, it } from 'vitest'

import { exerciseNotes, restText, setCellsOf } from '@/lib/pdf/planPdf'
import type { PlanExercise, SetType } from '@/types/training'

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

describe('plan PDF set boxes', () => {
  it('folds identical working sets into one box', () => {
    expect(setCellsOf(exercise({ setReps: ['10', '10', '10', '10'] }))).toEqual([{ label: '4 set', reps: '10', type: 'NORMAL' }])
  })

  it('keeps a box per set, with its kind, once any set is marked', () => {
    expect(setCellsOf(exercise({ setReps: ['15', '8', '6'], setTypes: ['ISINMA', 'NORMAL', 'TUKENIS'] }))).toEqual([
      { label: '1. set', reps: '15', type: 'ISINMA' },
      { label: '2. set', reps: '8', type: 'NORMAL' },
      { label: '3. set', reps: '6', type: 'TUKENIS' },
    ])
  })

  it('shows an exercise written the older way as it was', () => {
    expect(setCellsOf(exercise({ setReps: [] }))).toEqual([{ label: '3 set', reps: '8-12', type: 'NORMAL' }])
  })

  it('writes the rest in minutes where it reads better', () => {
    expect([45, 60, 90, 120, 150].map(restText)).toEqual(['45 sn', '1 dk', '1 dk 30 sn', '2 dk', '2 dk 30 sn'])
  })

  it('writes the superset partner, drops and clusters under the exercise with their labels, before the coach’s note', () => {
    const notes = exerciseNotes(
      exercise({
        setReps: ['10', '8', '12'],
        setTypes: ['NORMAL', 'NORMAL', 'DROP'],
        drops: [null, null, { count: 2, reps: '8', percent: 20 }],
        clusters: [{ fromSet: 1, toSet: 2, restSeconds: 15, repStep: -2 }],
        note: 'Yavaş in.',
      }),
      { label: 'A1', next: 'Lateral Raise' },
    )
    expect(notes).toEqual([
      { label: 'Süper set', text: 'Bitirince dinlenmeden Lateral Raise hareketine geç; dinlenmeyi ikisinden sonra ver.' },
      { label: 'Drop', text: '3. set: 2 düşüş × 8 tekrar, her düşüşte ağırlığı %20 azalt.' },
      { label: 'Küme', text: '1.–2. set: aralarında 15 sn dinlen, her sette 2 tekrar az.' },
      { label: 'Not', text: 'Yavaş in.' },
    ])
  })

  it('puts each set’s weight percentage in its box', () => {
    expect(setCellsOf(exercise({ setReps: ['12', '8', '8'], setTypes: ['ISINMA', 'NORMAL', 'NORMAL'], setWeightPercents: [70, 100, null] }))).toEqual([
      { label: '1. set', reps: '12', type: 'ISINMA', weight: '%70' },
      { label: '2. set', reps: '8', type: 'NORMAL', weight: '%100' },
      { label: '3. set', reps: '8', type: 'NORMAL' },
    ])
    expect(setCellsOf(exercise({ setReps: ['10', '10', '10'], setWeightPercents: [100, 100, 100] }))).toEqual([
      { label: '3 set', reps: '10', type: 'NORMAL', weight: '%100' },
    ])
  })

  it('reads an unknown kind as a working set', () => {
    expect(setCellsOf(exercise({ setReps: ['10', '8'], setTypes: ['ISINMA', 'BILINMEYEN' as SetType] }))[1].type).toBe('NORMAL')
  })
})

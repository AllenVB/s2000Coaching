import { describe, expect, it } from 'vitest'

import { chipsOf, exerciseNotes, restText } from '@/lib/pdf/planPdf'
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
    expect(chipsOf(exercise({ setReps: ['10', '10', '10', '10'] }))).toEqual([{ lead: '4 set ×', main: '10', kind: 'çalışma' }])
  })

  it('keeps a pill per set, with its kind, once any set is marked', () => {
    expect(chipsOf(exercise({ setReps: ['15', '8', '6'], setTypes: ['ISINMA', 'NORMAL', 'TUKENIS'] }))).toEqual([
      { main: '15', kind: 'ısınma' },
      { main: '8', kind: 'çalışma' },
      { main: '6', kind: 'tükeniş' },
    ])
  })

  it('shows an exercise written the older way as it was', () => {
    expect(chipsOf(exercise({ setReps: [] }))).toEqual([{ lead: '3 set ×', main: '8-12', kind: 'çalışma' }])
  })

  it('writes the rest in minutes where it reads better', () => {
    expect([45, 60, 90, 120, 150].map(restText)).toEqual(['45 sn', '1 dk', '1 dk 30 sn', '2 dk', '2 dk 30 sn'])
  })

  it('writes drops, clusters and the superset partner under the exercise, before the coach’s note', () => {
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
      'Süper set (A1): bitirince dinlenmeden Lateral Raise hareketine geç.',
      '3. set drop set: 2 düşüş × 8 tekrar, her düşüşte ağırlığı %20 azalt.',
      '1.–2. set küme: aralarında 15 sn dinlen, her sette 2 tekrar az.',
      'Yavaş in.',
    ])
  })

  it('puts each set’s weight percentage on its pill', () => {
    expect(chipsOf(exercise({ setReps: ['12', '8', '8'], setTypes: ['ISINMA', 'NORMAL', 'NORMAL'], setWeightPercents: [70, 100, null] }))).toEqual([
      { main: '12', kind: 'ısınma', weight: '%70' },
      { main: '8', kind: 'çalışma', weight: '%100' },
      { main: '8', kind: 'çalışma' },
    ])
    expect(chipsOf(exercise({ setReps: ['10', '10', '10'], setWeightPercents: [100, 100, 100] }))).toEqual([
      { lead: '3 set ×', main: '10', kind: 'çalışma', weight: '%100' },
    ])
  })
})

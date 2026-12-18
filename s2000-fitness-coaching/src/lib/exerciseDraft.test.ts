import { describe, expect, it } from 'vitest'

import { addSet, draftOf, inputOf, removeSet, setTypeAt, type ExerciseDraft } from '@/lib/exerciseDraft'
import type { PlanExercise } from '@/types/training'

const saved = {
  id: 'pe1',
  exercise: { id: 'ex1', name: 'Squat' },
  displayOrder: 0,
  setCount: 3,
  reps: '8',
  setReps: ['10', '8', '6'],
  setTypes: ['ISINMA', 'NORMAL', 'DROP'],
  drops: [null, null, { count: 2, reps: '6', percent: 20 }],
  clusters: [],
  supersetWithNext: false,
  targetWeightKg: 80,
  restSeconds: 120,
  note: null,
  lastPerformed: [],
} as unknown as PlanExercise

const draft = (change: Partial<ExerciseDraft>): ExerciseDraft => ({ ...draftOf(), name: 'Bench', ...change })

describe('exercise draft', () => {
  it('starts from what the plan holds', () => {
    const start = draftOf(saved)
    expect(start.sets.map((set) => set.type)).toEqual(['ISINMA', 'NORMAL', 'DROP'])
    expect(start.weight).toBe('80')
  })

  it('shows an exercise written the older way as one box per set', () => {
    const older = { ...saved, setReps: [], setTypes: undefined, drops: undefined, setCount: 2, reps: '8-10' } as unknown as PlanExercise
    expect(draftOf(older).sets.map((set) => set.reps)).toEqual(['8-10', '8-10'])
  })

  it('keeps the catalogue entry when the name is unchanged', () => {
    const result = inputOf(draftOf(saved), saved)
    expect('input' in result && result.input.exerciseId).toBe('ex1')
    expect('input' in result && result.input.exerciseName).toBeUndefined()
  })

  it('sends the typed name for a new exercise and drops empty sets at the end', () => {
    const result = inputOf(draft({ sets: [{ reps: ' 12 ', type: 'NORMAL', drop: null }, { reps: '', type: 'NORMAL', drop: null }], weight: '62,5' }))
    expect(result).toMatchObject({ input: { exerciseName: 'Bench', setReps: ['12'], setTypes: ['NORMAL'], drops: [null], targetWeightKg: 62.5 } })
  })

  it('says what is wrong', () => {
    expect(inputOf(draft({ name: ' ' }))).toEqual({ error: 'Egzersiz adını yaz.' })
    expect(inputOf(draft({}))).toEqual({ error: 'En az 1.set için tekrar yaz.' })
    const gap = draft({ sets: [{ reps: '', type: 'NORMAL', drop: null }, { reps: '8', type: 'NORMAL', drop: null }] })
    expect(inputOf(gap)).toEqual({ error: '1.set boş ama sonraki setler dolu; boş seti sil ya da doldur.' })
    expect(inputOf(draft({ sets: [{ reps: '8', type: 'NORMAL', drop: null }], rest: '-5' }))).toHaveProperty('error')
    const drop = draft({ sets: [{ reps: '8', type: 'DROP', drop: { count: 2, reps: ' ', percent: 20 } }] })
    expect(inputOf(drop)).toEqual({ error: '1.set drop set: düşüş tekrarını yaz.' })
  })

  it('opens a drop from the set reps and closes it with another kind', () => {
    const start = draft({ sets: [{ reps: '10', type: 'NORMAL', drop: null }] })
    const dropped = setTypeAt(start, 0, 'DROP')
    expect(dropped.sets[0].drop).toEqual({ count: 2, reps: '10', percent: 20 })
    expect(setTypeAt(dropped, 0, 'NORMAL').sets[0].drop).toBeNull()
  })

  it('moves clusters up when a set before them goes, and drops the one it was in', () => {
    const start = draft({
      sets: ['10', '8', '6', '6', '6'].map((reps) => ({ reps, type: 'NORMAL' as const, drop: null })),
      clusters: [
        { fromSet: 1, toSet: 2, restSeconds: 15, repStep: null },
        { fromSet: 4, toSet: 5, restSeconds: 15, repStep: null },
      ],
    })
    const after = removeSet(start, 1)
    expect(after.sets).toHaveLength(4)
    expect(after.clusters).toEqual([{ fromSet: 3, toSet: 4, restSeconds: 15, repStep: null }])
  })

  it('adds a set with the reps of the last one, up to ten', () => {
    const one = draft({ sets: [{ reps: '12', type: 'NORMAL', drop: null }] })
    expect(addSet(one).sets[1].reps).toBe('12')
    let full = one
    for (let i = 0; i < 12; i += 1) full = addSet(full)
    expect(full.sets).toHaveLength(10)
  })
})

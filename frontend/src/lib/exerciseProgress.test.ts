import { describe, expect, it } from 'vitest'

import { exerciseProgress, sparklinePath } from './exerciseProgress'

const entry = (sessionNumber: number, topWeightKg: number | null) => ({ sessionNumber, performedOn: '2026-11-01', topWeightKg })

describe('exerciseProgress', () => {
  it('needs two weighted sessions and skips the ones without a weight', () => {
    expect(exerciseProgress(undefined)).toBeNull()
    expect(exerciseProgress([entry(1, 40), entry(2, null)])).toBeNull()
    const progress = exerciseProgress([entry(1, 40), entry(2, null), entry(3, 42.5), entry(4, 45), entry(5, 42.5)])
    expect(progress).toMatchObject({ first: 40, last: 42.5, change: 2.5, best: 45 })
    expect(progress?.points).toHaveLength(4)
  })
})

describe('sparklinePath', () => {
  it('puts the lowest weight at the bottom and the highest at the top', () => {
    expect(sparklinePath([{ weight: 40 }, { weight: 50 }], 100, 20, 0)).toBe('0.0,20.0 100.0,0.0')
    expect(sparklinePath([{ weight: 40 }, { weight: 40 }], 100, 20, 0)).toBe('0.0,10.0 100.0,10.0')
  })
})

import { describe, expect, it } from 'vitest'

import { ONE_REP_MAX_LIMITS, PROTEIN_GOALS, oneRepMax, proteinRange } from './calculators'

describe('one-rep max', () => {
  it('returns the weight itself for a single', () => {
    const result = oneRepMax(100, 1)
    expect(result.estimate).toBeCloseTo(100)
    expect(result.epley).toBe(100)
  })

  it('matches the textbook formulas for 100 kg x 5', () => {
    const result = oneRepMax(100, 5)
    expect(result.epley).toBeCloseTo(116.67, 1) // 100 * (1 + 5/30)
    expect(result.brzycki).toBeCloseTo(112.5, 1) // 100 * 36 / 32
    expect(result.lombardi).toBeCloseTo(117.46, 1) // 100 * 5^0.10
    expect(result.estimate).toBeCloseTo((116.67 + 112.5 + 117.46) / 3, 1)
  })

  it('grows with the reps and stays finite across the accepted range', () => {
    let previous = 0
    for (let reps = ONE_REP_MAX_LIMITS.reps.min; reps <= ONE_REP_MAX_LIMITS.reps.max; reps++) {
      const { estimate } = oneRepMax(80, reps)
      expect(Number.isFinite(estimate)).toBe(true)
      expect(estimate).toBeGreaterThan(previous)
      previous = estimate
    }
  })
})

describe('protein', () => {
  it('multiplies the published g/kg ranges by body weight', () => {
    const muscle = PROTEIN_GOALS.find((goal) => goal.value === 'muscle')!
    expect(proteinRange(80, muscle)).toEqual({ lowG: 128, highG: 160 })
    const health = PROTEIN_GOALS.find((goal) => goal.value === 'health')!
    expect(proteinRange(70, health)).toEqual({ lowG: 56, highG: 70 })
  })

  it('never lets a range run backwards', () => {
    for (const goal of PROTEIN_GOALS) {
      expect(goal.high).toBeGreaterThanOrEqual(goal.low)
    }
  })
})

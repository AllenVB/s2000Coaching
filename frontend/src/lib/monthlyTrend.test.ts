import { describe, expect, it } from 'vitest'

import { formatChange, monthsBetween, shortMonth, summaryOf, trendsOf, verdictOf } from '@/lib/monthlyTrend'
import type { MonthlyRecord } from '@/types/monthlyRecord'

function record(period: string, figures: Partial<MonthlyRecord>): MonthlyRecord {
  return {
    id: period,
    period,
    heightCm: null,
    weightKg: null,
    shoulderCm: null,
    chestCm: null,
    armCm: null,
    neckCm: null,
    waistCm: null,
    hipCm: null,
    thighCm: null,
    updatedAt: '2026-12-01',
    ...figures,
  }
}

describe('judging a change', () => {
  it('counts growing muscle girths and a shrinking waist as better', () => {
    expect(verdictOf('armCm', 'cm', 1.5)).toBe('better')
    expect(verdictOf('waistCm', 'cm', -2)).toBe('better')
  })

  it('counts the opposite as worse', () => {
    expect(verdictOf('armCm', 'cm', -1)).toBe('worse')
    expect(verdictOf('waistCm', 'cm', 1.2)).toBe('worse')
  })

  it('calls a change within the tape\'s noise steady, and has no verdict on weight, neck or hips', () => {
    expect(verdictOf('armCm', 'cm', 0.3)).toBe('steady')
    expect(verdictOf('weightKg', 'kg', 0.2)).toBe('steady')
    expect(verdictOf('weightKg', 'kg', 2)).toBe('neutral')
    expect(verdictOf('neckCm', 'cm', -1)).toBe('neutral')
    expect(verdictOf('hipCm', 'cm', 3)).toBe('neutral')
  })

  it('has nothing to judge on a first entry', () => {
    expect(verdictOf('armCm', 'cm', null)).toBeNull()
  })
})

describe('the trend of each figure', () => {
  const records = [
    record('2026-10', { weightKg: 82, armCm: 36.5, waistCm: 86, heightCm: 180 }),
    record('2026-08', { weightKg: 80, armCm: 35, waistCm: 88, heightCm: 180 }),
    record('2026-09', { weightKg: 81, armCm: 35.4, waistCm: 88.5, heightCm: 180 }),
  ]
  const trends = trendsOf(records)
  const of = (key: string) => trends.find((trend) => trend.key === key)!

  it('reads the months oldest first whatever order they come in', () => {
    expect(of('weightKg').points.map((point) => point.period)).toEqual(['2026-08', '2026-09', '2026-10'])
  })

  it('leaves height out and figures never entered', () => {
    expect(trends.some((trend) => trend.key === 'heightCm')).toBe(false)
    expect(trends.some((trend) => trend.key === 'chestCm')).toBe(false)
  })

  it('gives the change since the entry before and since the first', () => {
    expect(of('armCm').change).toBe(1.1)
    expect(of('armCm').sinceFirst).toBe(1.5)
    expect(of('armCm').verdict).toBe('better')
    expect(of('waistCm').change).toBe(-2.5)
    expect(of('waistCm').verdict).toBe('better')
    expect(of('weightKg').verdict).toBe('neutral')
  })

  it('compares with the last month that has the figure, skipping months without it', () => {
    const gap = trendsOf([record('2026-06', { armCm: 34 }), record('2026-07', { waistCm: 90 }), record('2026-09', { armCm: 35 })])
    const arm = gap.find((trend) => trend.key === 'armCm')!
    expect(arm.previous?.period).toBe('2026-06')
    expect(arm.change).toBe(1)
  })

  it('has no change on a single entry', () => {
    const [only] = trendsOf([record('2026-09', { armCm: 35 })])
    expect(only.change).toBeNull()
    expect(only.sinceFirst).toBeNull()
    expect(only.verdict).toBeNull()
  })

  it('finds the highest and lowest', () => {
    expect(of('waistCm').highest).toEqual({ period: '2026-09', value: 88.5 })
    expect(of('waistCm').lowest).toEqual({ period: '2026-10', value: 86 })
  })

  it('sums up how many figures improved, slipped or held', () => {
    const mixed = trendsOf([
      record('2026-09', { armCm: 35, chestCm: 100, waistCm: 85, weightKg: 80, thighCm: 58 }),
      record('2026-10', { armCm: 36, chestCm: 99, waistCm: 85.1, weightKg: 81.5, thighCm: 58.2 }),
    ])
    expect(summaryOf(mixed)).toEqual({ better: 1, worse: 1, steady: 2, neutral: 1 })
  })
})

describe('writing a change', () => {
  it('uses a sign and a decimal comma', () => {
    expect(formatChange(1.24)).toBe('+1,2')
    expect(formatChange(-0.8)).toBe('−0,8')
    expect(formatChange(3)).toBe('+3')
    expect(formatChange(0.02)).toBe('0')
  })

  it('names a month shortly and counts months between two', () => {
    expect(shortMonth('2026-08')).toBe('Ağu 26')
    expect(shortMonth('2027-01')).toBe('Oca 27')
    expect(monthsBetween('2026-08', '2026-11')).toBe(3)
    expect(monthsBetween('2025-11', '2026-02')).toBe(3)
  })
})

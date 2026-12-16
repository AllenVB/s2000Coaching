import { describe, expect, it } from 'vitest'

import { daysBetween, formatChange, shortDate, summaryOf, trendsOf, verdictOf } from '@/lib/monthlyTrend'
import type { MonthlyRecord } from '@/types/monthlyRecord'

/** A table taken on `date` ("YYYY-MM-DD"); a bare "YYYY-MM" means the first of that month. */
function record(date: string, figures: Partial<MonthlyRecord>): MonthlyRecord {
  const day = date.length === 7 ? `${date}-01` : date
  return {
    id: day,
    period: day.slice(0, 7),
    recordedOn: day,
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
    expect(of('weightKg').points.map((point) => point.date)).toEqual(['2026-08-01', '2026-09-01', '2026-10-01'])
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
    expect(arm.previous?.date).toBe('2026-06-01')
    expect(arm.change).toBe(1)
  })

  it('reads up to four tables a month as separate points, in date order', () => {
    const weekly = trendsOf([
      record('2026-10-21', { weightKg: 81.4 }),
      record('2026-10-07', { weightKg: 82 }),
      record('2026-10-28', { weightKg: 81 }),
      record('2026-10-14', { weightKg: 81.8 }),
    ]).find((trend) => trend.key === 'weightKg')!
    expect(weekly.points.map((point) => point.date)).toEqual(['2026-10-07', '2026-10-14', '2026-10-21', '2026-10-28'])
    expect(weekly.change).toBe(-0.4)
    expect(weekly.sinceFirst).toBe(-1)
  })

  it('has no change on a single entry', () => {
    const [only] = trendsOf([record('2026-09', { armCm: 35 })])
    expect(only.change).toBeNull()
    expect(only.sinceFirst).toBeNull()
    expect(only.verdict).toBeNull()
  })

  it('finds the highest and lowest', () => {
    expect(of('waistCm').highest).toEqual({ date: '2026-09-01', value: 88.5 })
    expect(of('waistCm').lowest).toEqual({ date: '2026-10-01', value: 86 })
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

  it('names a day shortly and counts the days between two', () => {
    expect(shortDate('2026-08-07')).toBe('7 Ağu')
    expect(shortDate('2027-01-21')).toBe('21 Oca')
    expect(daysBetween('2026-10-07', '2026-10-28')).toBe(21)
    expect(daysBetween('2026-10-28', '2026-11-04')).toBe(7)
    expect(daysBetween('2025-12-30', '2026-01-02')).toBe(3)
  })
})

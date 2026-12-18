import { describe, expect, it } from 'vitest'

import { changeOf, metricsOf, valueText, type StudentRecords } from '@/lib/studentData'

const empty: StudentRecords = { gender: null, heightCm: null, records: [], measurements: [], checkIns: [], activity: [], intakes: [], activePlan: null }

describe('student data', () => {
  it('lists every figure even with nothing entered', () => {
    const metrics = metricsOf(empty)
    expect(metrics.find((metric) => metric.key === 'w-weight')?.points).toEqual([])
    expect(new Set(metrics.map((metric) => metric.group))).toEqual(new Set(['Aylık', 'Haftalık', 'Günlük']))
  })

  it('puts the weekly weigh-ins in date order', () => {
    const measurements = [
      { id: '2', measuredOn: '2026-03-08', weightKg: 81 },
      { id: '1', measuredOn: '2026-03-01', weightKg: 82.5 },
    ] as StudentRecords['measurements']
    const weight = metricsOf({ ...empty, measurements }).find((metric) => metric.key === 'w-weight')
    expect(weight?.points).toEqual([
      { date: '2026-03-01', value: 82.5 },
      { date: '2026-03-08', value: 81 },
    ])
  })

  it('leaves out daily steps that were not entered', () => {
    const activity = [
      { id: 'a', performedOn: '2026-03-02', steps: null, cardioMinutes: 20 },
      { id: 'b', performedOn: '2026-03-01', steps: 9000, cardioMinutes: null },
    ] as StudentRecords['activity']
    const metrics = metricsOf({ ...empty, activity })
    expect(metrics.find((metric) => metric.key === 'd-steps')?.points).toEqual([{ date: '2026-03-01', value: 9000 }])
    expect(metrics.find((metric) => metric.key === 'd-cardio')?.points).toEqual([{ date: '2026-03-02', value: 20 }])
  })

  it('gives the latest value and the change since the first', () => {
    const metric = { key: 'k', label: 'Kilo', unit: 'kg', group: 'Haftalık' as const, decimals: 1, points: [{ date: 'a', value: 84 }, { date: 'b', value: 81.5 }] }
    expect(changeOf(metric)).toEqual({ last: 81.5, change: -2.5 })
    expect(changeOf({ ...metric, points: [{ date: 'a', value: 84 }] })).toEqual({ last: 84, change: null })
    expect(changeOf({ ...metric, points: [] })).toBeNull()
  })

  it('writes values the Turkish way', () => {
    expect(valueText(81.5, 1)).toBe('81,5')
    expect(valueText(9000, 0)).toBe('9.000')
  })
})

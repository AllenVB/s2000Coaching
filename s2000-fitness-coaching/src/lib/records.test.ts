import { describe, expect, it } from 'vitest'

import { derivedRows, emptyFigures, liveRecord, recordInput } from '@/lib/records'
import type { MonthlyRecord } from '@/types/monthlyRecord'

function saved(recordedOn: string): MonthlyRecord {
  return { ...liveRecord(emptyFigures()), id: recordedOn, period: recordedOn.slice(0, 7), recordedOn, weightKg: 80 }
}

describe('body-figure tables', () => {
  const values = { ...emptyFigures(), weightKg: '82,4', waistCm: '84' }

  it('sends the typed figures with the day, empty ones as null', () => {
    const result = recordInput(values, '2026-12-17', [], '2026-12-17')
    expect(result).toHaveProperty('input')
    if ('input' in result) {
      expect(result.input.recordedOn).toBe('2026-12-17')
      expect(result.input.weightKg).toBe(82.4)
      expect(result.input.waistCm).toBe(84)
      expect(result.input.chestCm).toBeNull()
    }
  })

  it('refuses the future, a day already taken, a fifth table in a month, and an empty table', () => {
    expect(recordInput(values, '2026-12-18', [], '2026-12-17')).toEqual({ error: 'Gelecekteki bir gün için veri girilemez.' })
    expect(recordInput(values, '2026-12-17', [saved('2026-12-17')], '2026-12-17')).toHaveProperty('error')
    const four = ['2026-12-01', '2026-12-05', '2026-12-09', '2026-12-13'].map(saved)
    expect(recordInput(values, '2026-12-17', four, '2026-12-17')).toEqual({
      error: '12/2026 için en fazla 4 kayıt girilebilir. Düzeltme için koçuna yaz.',
    })
    expect(recordInput(emptyFigures(), '2026-12-17', [], '2026-12-17')).toEqual({ error: 'En az bir değer gir.' })
    expect(recordInput({ ...values, armCm: '0' }, '2026-12-17', [], '2026-12-17')).toEqual({ error: 'Kol Çevresi için geçerli bir sayı gir.' })
  })

  it('works out BMI from the profile height when the table has none', () => {
    const rows = derivedRows(liveRecord({ ...emptyFigures(), weightKg: '80' }), 'MALE', 180)
    expect(rows[0]).toEqual(['VKİ', '24,7'])
    expect(rows[1][1]).toBeNull()
  })
})

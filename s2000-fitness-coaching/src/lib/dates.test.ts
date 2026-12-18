import { describe, expect, it } from 'vitest'

import { amountText, dateTimeText, dayText, isIsoDate, monthText, relativeDayText, shiftDay, shortDayText, todayIso } from '@/lib/dates'

describe('dates', () => {
  it('takes today from Türkiye, not from UTC', () => {
    // 22:30 UTC on the 16th is already 01:30 on the 17th in Istanbul.
    expect(todayIso(new Date('2026-12-16T22:30:00Z'))).toBe('2026-12-17')
    expect(todayIso(new Date('2026-12-16T20:59:00Z'))).toBe('2026-12-16')
  })

  it('moves across months and years', () => {
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28')
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('accepts only real days', () => {
    expect(isIsoDate('2026-02-28')).toBe(true)
    expect(isIsoDate('2026-02-30')).toBe(false)
    expect(isIsoDate('17.12.2026')).toBe(false)
  })

  it('writes days the Turkish way', () => {
    expect(dayText('2026-12-07')).toBe('7 Aralık 2026')
    expect(shortDayText('2026-08-07')).toBe('7 Ağu')
    expect(monthText('2026-02')).toBe('Şubat 2026')
    expect(dateTimeText('2026-12-17T11:05:00Z')).toBe('17.12.2026 14:05')
  })

  it('names today and yesterday', () => {
    expect(relativeDayText('2026-12-17', '2026-12-17')).toBe('Bugün')
    expect(relativeDayText('2026-12-16', '2026-12-17')).toBe('Dün')
    expect(relativeDayText('2026-12-10', '2026-12-17')).toBe('10 Aralık 2026')
  })

  it('writes amounts with dots and a decimal comma', () => {
    expect(amountText(2450)).toBe('2.450')
    expect(amountText(3.5)).toBe('3,5')
    expect(amountText(12500.04)).toBe('12.500')
    expect(amountText(-250)).toBe('-250')
  })
})

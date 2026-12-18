import { describe, expect, it } from 'vitest'

import { macrosOf, mondayOf, percentTotal, recentWeeks, weekValues } from '@/lib/weekly'

describe('weeks', () => {
  it('finds the Monday of any day, Sunday included', () => {
    expect(mondayOf('2026-12-17')).toBe('2026-12-14')
    expect(mondayOf('2026-12-14')).toBe('2026-12-14')
    expect(mondayOf('2026-12-20')).toBe('2026-12-14')
  })

  it('lists this week and the ones before it, newest first', () => {
    expect(recentWeeks(3, '2026-12-17')).toEqual(['2026-12-14', '2026-12-07', '2026-11-30'])
  })
})

describe('a week of eating', () => {
  it('splits the calories into grams for the week and for a day', () => {
    expect(macrosOf(14000, 50, 25, 25)).toEqual({ calories: 14000, carbsG: 1750, fatG: 388.9, proteinG: 875 })
    expect(macrosOf(14000, 50, 25, 25, 7)).toEqual({ calories: 2000, carbsG: 250, fatG: 55.6, proteinG: 125 })
  })

  it('takes whole numbers whose percentages add up to 100', () => {
    expect(weekValues({ calories: '14000', carbs: '50', fat: '25', protein: '25' })).toEqual({
      values: { calories: 14000, carbsPercent: 50, fatPercent: 25, proteinPercent: 25 },
    })
  })

  it('says what is wrong otherwise', () => {
    expect(weekValues({ calories: '', carbs: '50', fat: '25', protein: '25' })).toEqual({ error: expect.stringMatching(/kalori/) })
    expect(weekValues({ calories: '14000', carbs: '50,5', fat: '25', protein: '25' })).toEqual({ error: expect.stringMatching(/tam sayı/) })
    expect(weekValues({ calories: '14000', carbs: '50', fat: '30', protein: '25' })).toEqual({ error: 'Yüzdelerin toplamı 100 olmalı (şu an 105).' })
    expect(percentTotal({ calories: '', carbs: '40', fat: '', protein: '30' })).toBe(70)
  })
})

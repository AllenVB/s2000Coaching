import { describe, expect, it } from 'vitest'

import { groupByDay, slotForHour, type MealPhoto } from './mealPhoto'

const photo = (id: string, eatenOn: string, slot: MealPhoto['slot'], createdAt = '2026-11-27T10:00:00Z'): MealPhoto => ({
  id,
  eatenOn,
  slot,
  note: null,
  createdAt,
})

describe('groupByDay', () => {
  it('puts the newest day first and each day in the order it runs', () => {
    const days = groupByDay([
      photo('a', '2026-11-26', 'AKSAM'),
      photo('b', '2026-11-27', 'AKSAM'),
      photo('c', '2026-11-27', 'KAHVALTI'),
      photo('d', '2026-11-27', 'OGLE'),
    ])
    expect(days.map((day) => day.day)).toEqual(['2026-11-27', '2026-11-26'])
    expect(days[0].photos.map((item) => item.id)).toEqual(['c', 'd', 'b'])
  })

  it('keeps two photos of the same meal in the order they were added', () => {
    const [day] = groupByDay([
      photo('later', '2026-11-27', 'OGLE', '2026-11-27T12:30:00Z'),
      photo('first', '2026-11-27', 'OGLE', '2026-11-27T12:00:00Z'),
    ])
    expect(day.photos.map((item) => item.id)).toEqual(['first', 'later'])
  })
})

describe('slotForHour', () => {
  it('guesses the meal from the time of day', () => {
    expect(slotForHour(8)).toBe('KAHVALTI')
    expect(slotForHour(13)).toBe('OGLE')
    expect(slotForHour(16)).toBe('ARA_OGUN')
    expect(slotForHour(20)).toBe('AKSAM')
    expect(slotForHour(23)).toBe('GECE')
    expect(slotForHour(2)).toBe('GECE')
  })
})

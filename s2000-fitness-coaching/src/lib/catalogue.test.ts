import { describe, expect, it } from 'vitest'

import { filterCatalogue, groupsIn, setRepsOf, type CatalogueExercise } from '@/lib/catalogue'
import { isLegalSlug } from '@/lib/legal'
import { DEMO_PLAN, isDemoDay } from '@/lib/demo'

const list: CatalogueExercise[] = [
  { id: '1', name: 'Bench Press', muscleGroup: 'GOGUS' },
  { id: '2', name: 'Squat', muscleGroup: 'BACAK' },
  { id: '3', name: 'Şınav', muscleGroup: 'GOGUS' },
]

describe('catalogue', () => {
  it('finds by name or group, Turkish-aware, and by the chosen group', () => {
    expect(filterCatalogue(list, 'sinav', null).map((entry) => entry.id)).toEqual(['3'])
    expect(filterCatalogue(list, 'gogus', null).map((entry) => entry.id)).toEqual(['1', '3'])
    expect(filterCatalogue(list, '', 'BACAK').map((entry) => entry.id)).toEqual(['2'])
  })

  it('lists only the groups that have exercises, in the usual order', () => {
    expect(groupsIn(list)).toEqual(['GOGUS', 'BACAK'])
  })

  it('writes one rep target per set, between one and ten sets', () => {
    expect(setRepsOf(3, '8-10')).toEqual(['8-10', '8-10', '8-10'])
    expect(setRepsOf(0, '')).toEqual(['10'])
    expect(setRepsOf(25, '5')).toHaveLength(10)
  })
})

describe('legal pages and the demo plan', () => {
  it('knows only the pages the app shows', () => {
    expect(isLegalSlug('kvkk')).toBe(true)
    expect(isLegalSlug('mesafeli-satis')).toBe(false)
  })

  it('marks the demo days so the day screen reads them locally', () => {
    expect(DEMO_PLAN.days.every((day) => isDemoDay(day.id))).toBe(true)
    expect(isDemoDay('3f2a-real-id')).toBe(false)
  })
})

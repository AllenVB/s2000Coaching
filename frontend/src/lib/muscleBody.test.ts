import { describe, expect, it } from 'vitest'

import { MUSCLES as BODY_MUSCLES } from '@/lib/muscleMap'
import { bodyRegions, muscleOfRegion, regionColors } from '@/lib/muscleBody'
import { MUSCLES } from '@/types/training'

describe('the figure and the server muscles', () => {
  it('covers every region of the figure exactly once', () => {
    const regions = MUSCLES.flatMap(({ value }) => bodyRegions(value))
    expect([...regions].sort()).toEqual(BODY_MUSCLES.map((entry) => entry.value).sort())
  })

  it('maps a tapped region back to its muscle', () => {
    expect(muscleOfRegion('upperBack')).toBe('KANAT')
    expect(muscleOfRegion('abductors')).toBe('KALCA')
    expect(muscleOfRegion('chest')).toBe('GOGUS')
  })

  it('colours every region of a muscle', () => {
    expect(regionColors(new Map([['KANAT', '#fff']]))).toEqual({ lats: '#fff', upperBack: '#fff' })
  })
})

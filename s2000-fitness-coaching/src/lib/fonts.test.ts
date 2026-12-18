import { describe, expect, it } from 'vitest'

import { DISPLAY, fontOf, weightOf } from '@/lib/fonts'

describe('fonts', () => {
  it('rounds a weight to the files there are', () => {
    expect(weightOf(undefined)).toBe(400)
    expect(weightOf('bold')).toBe(700)
    expect(weightOf('900')).toBe(800)
    expect(weightOf('300')).toBe(400)
    expect(weightOf(650)).toBe(700)
  })

  it('gives body text the Plus Jakarta Sans file of its weight', () => {
    expect(fontOf({ fontWeight: '700' })).toEqual({ fontFamily: 'PlusJakartaSans_700Bold', fontWeight: 'normal' })
    expect(fontOf({})).toEqual({ fontFamily: 'PlusJakartaSans_400Regular', fontWeight: 'normal' })
  })

  it('uses the italic file for italic text', () => {
    expect(fontOf({ fontStyle: 'italic', fontWeight: '600' })).toEqual({ fontFamily: 'PlusJakartaSans_600SemiBold_Italic', fontWeight: 'normal', fontStyle: 'normal' })
  })

  it('gives headings Bricolage Grotesque', () => {
    expect(fontOf({ fontFamily: DISPLAY, fontWeight: '800' })).toEqual({ fontFamily: 'BricolageGrotesque_800ExtraBold', fontWeight: 'normal' })
  })

  it('leaves a family of its own alone', () => {
    expect(fontOf({ fontFamily: 'Menlo', fontWeight: '700' })).toBeNull()
  })
})

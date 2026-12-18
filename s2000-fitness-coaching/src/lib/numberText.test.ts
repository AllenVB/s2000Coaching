import { describe, expect, it } from 'vitest'

import { numberOf, textOf } from '@/lib/numberText'

describe('number boxes', () => {
  it('reads what the coach types', () => {
    expect(numberOf(' 62,5 ')).toBe(62.5)
    expect(numberOf('2400')).toBe(2400)
    expect(numberOf('')).toBeNull()
    expect(numberOf('-3')).toBeNaN()
    expect(numberOf('abc')).toBeNaN()
  })

  it('writes a stored number back', () => {
    expect(textOf(2.5)).toBe('2,5')
    expect(textOf(null)).toBe('')
  })
})

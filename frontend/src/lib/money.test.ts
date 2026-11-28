import { describe, expect, it } from 'vitest'

import { discountPercent } from './money'

describe('discountPercent', () => {
  it('shows the coaching packages’ discounts, never more than the real one', () => {
    expect(discountPercent(299000, 400000)).toBe(25) // 25,25 %
    expect(discountPercent(799000, 1200000)).toBe(33) // 33,42 %
    expect(discountPercent(1499000, 2400000)).toBe(37) // 37,54 %
  })

  it('keeps an exact percentage exact', () => {
    expect(discountPercent(670000, 1000000)).toBe(33)
    expect(discountPercent(750000, 1000000)).toBe(25)
  })

  it('shows nothing without a lower price', () => {
    expect(discountPercent(299000, 299000)).toBe(0)
    expect(discountPercent(299000, 0)).toBe(0)
  })
})

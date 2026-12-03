import { describe, expect, it } from 'vitest'

import { releaseStep, screenIndex } from '@/lib/screenSwipe'

const PATHS = ['/uye/planlarim', '/uye/olcumlerim', '/uye', '/uye/mesajlar', '/uye/profil']

describe('screen order', () => {
  it('finds a screen, with or without a trailing slash', () => {
    expect(screenIndex(PATHS, '/uye')).toBe(2)
    expect(screenIndex(PATHS, '/uye/')).toBe(2)
    expect(screenIndex(PATHS, '/uye/profil/')).toBe(4)
  })

  it('leaves sub-pages out', () => {
    expect(screenIndex(PATHS, '/uye/planlarim/antrenman/abc')).toBe(-1)
  })
})

describe('letting go', () => {
  it('turns past a third of the width, towards the side dragged from', () => {
    expect(releaseStep(-150, 600, 390, true, true)).toBe(1)
    expect(releaseStep(150, 600, 390, true, true)).toBe(-1)
  })

  it('springs back after a short slow drag', () => {
    expect(releaseStep(-60, 600, 390, true, true)).toBe(0)
  })

  it('turns on a quick flick', () => {
    expect(releaseStep(-60, 80, 390, true, true)).toBe(1)
  })

  it('does not turn past the first or last screen', () => {
    expect(releaseStep(200, 300, 390, false, true)).toBe(0)
    expect(releaseStep(-200, 300, 390, true, false)).toBe(0)
  })
})

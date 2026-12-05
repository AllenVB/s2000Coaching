import { describe, expect, it } from 'vitest'

import { canSaveShares, sharesText, sharesTotal, sourceNote, stepShare } from './muscleShares'

describe('stepShare', () => {
  it('adds a muscle at the first step and keeps the muscles in their own order', () => {
    const shares = stepShare([{ muscle: 'TRICEPS', share: 20 }], 'GOGUS', 5)

    expect(shares).toEqual([
      { muscle: 'GOGUS', share: 5 },
      { muscle: 'TRICEPS', share: 20 },
    ])
  })

  it('drops a muscle that reaches zero and never goes past 100', () => {
    expect(stepShare([{ muscle: 'GOGUS', share: 5 }], 'GOGUS', -5)).toEqual([])
    expect(stepShare([{ muscle: 'GOGUS', share: 100 }], 'GOGUS', 5)).toEqual([{ muscle: 'GOGUS', share: 100 }])
  })
})

describe('canSaveShares', () => {
  it('allows an empty split or one that adds up to exactly 100', () => {
    expect(canSaveShares([])).toBe(true)
    expect(canSaveShares([{ muscle: 'GOGUS', share: 60 }, { muscle: 'TRICEPS', share: 40 }])).toBe(true)
    expect(canSaveShares([{ muscle: 'GOGUS', share: 60 }, { muscle: 'TRICEPS', share: 20 }])).toBe(false)
  })

  it('adds the shares up', () => {
    expect(sharesTotal([{ muscle: 'GOGUS', share: 60 }, { muscle: 'TRICEPS', share: 25 }])).toBe(85)
  })
})

describe('sharesText', () => {
  it('names the largest share first', () => {
    expect(
      sharesText([
        { muscle: 'TRICEPS', share: 20 },
        { muscle: 'GOGUS', share: 60 },
        { muscle: 'ON_OMUZ', share: 20 },
      ]),
    ).toBe('Göğüs %60 · Triceps %20 · Ön omuz %20')
  })
})

describe('sourceNote', () => {
  it('says where a split the coach did not set comes from', () => {
    expect(sourceNote('NAME')).toBe('addan')
    expect(sourceNote('GROUP')).toBe('gruptan')
    expect(sourceNote('NAMED')).toBe('')
  })
})

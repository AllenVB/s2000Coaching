import { describe, expect, it } from 'vitest'

import { clustersToSend, defaultDrop, parseStep } from './setSystemDrafts'

describe('set system drafts', () => {
  it('starts a new drop set from the set’s own reps', () => {
    expect(defaultDrop(' 10 ')).toEqual({ count: 2, reps: '10', percent: 20 })
  })

  it('reads a rep step, empty as none and anything else as wrong', () => {
    expect(parseStep('-2')).toBe(-2)
    expect(parseStep('+1')).toBe(1)
    expect(parseStep('')).toBeNull()
    expect(parseStep('iki')).toBeNaN()
  })

  it('turns the boxes into clusters, or says what is wrong', () => {
    expect(clustersToSend([{ fromSet: 1, toSet: 2, rest: '15', step: '-2' }], 3)).toEqual({
      clusters: [{ fromSet: 1, toSet: 2, restSeconds: 15, repStep: -2 }],
    })
    expect(clustersToSend([{ fromSet: 1, toSet: 2, rest: '', step: '' }], 3)).toEqual({
      error: '1.–2. set kümesi: aradaki dinlenmeyi 5-180 saniye olarak yaz.',
    })
    expect(clustersToSend([{ fromSet: 2, toSet: 4, rest: '15', step: '' }], 3)).toHaveProperty('error')
    expect(clustersToSend([{ fromSet: 1, toSet: 2, rest: '15', step: 'x' }], 3)).toHaveProperty('error')
  })
})

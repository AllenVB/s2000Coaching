import { describe, expect, it } from 'vitest'

import { applyRepStep, clusterOfSet, clusterText, dropText, supersetLabels } from './training'

describe('set systems', () => {
  it('reads a drop set out in words', () => {
    expect(dropText({ count: 2, reps: '8-10', percent: 20 })).toBe('2 düşüş × 8-10 tekrar, her düşüşte ağırlığı %20 azalt')
    expect(dropText({ count: 1, reps: 'tükeniş', percent: 30 })).toBe('1 düşüş × tükeniş, her düşüşte ağırlığı %30 azalt')
  })

  it('reads a cluster out in words, with or without a rep step', () => {
    expect(clusterText({ fromSet: 1, toSet: 2, restSeconds: 15, repStep: -2 })).toBe(
      '1.–2. set küme: aralarında 15 sn dinlen, her sette 2 tekrar az',
    )
    expect(clusterText({ fromSet: 3, toSet: 5, restSeconds: 20, repStep: null })).toBe('3.–5. set küme: aralarında 20 sn dinlen')
  })

  it('finds the cluster a set belongs to', () => {
    const exercise = { clusters: [{ fromSet: 2, toSet: 3, restSeconds: 15, repStep: null }] }
    expect(clusterOfSet(exercise, 0)).toBeUndefined()
    expect(clusterOfSet(exercise, 2)?.fromSet).toBe(2)
  })

  it('labels supersets A1/A2, B1/B2 and leaves a lone last link unlabelled', () => {
    const labels = supersetLabels([
      { id: 'a', supersetWithNext: true },
      { id: 'b', supersetWithNext: false },
      { id: 'c' },
      { id: 'd', supersetWithNext: true },
      { id: 'e', supersetWithNext: true },
      { id: 'f' },
      { id: 'g', supersetWithNext: true },
    ])
    expect(Object.fromEntries(labels)).toEqual({ a: 'A1', b: 'A2', d: 'B1', e: 'B2', f: 'B3' })
  })

  it('fills a cluster’s later sets from the first and the step', () => {
    expect(applyRepStep(['10', '', '', '12'], { fromSet: 1, toSet: 3, repStep: -2 })).toEqual(['10', '8', '6', '12'])
    expect(applyRepStep(['3', '', ''], { fromSet: 1, toSet: 3, repStep: -2 })).toEqual(['3', '1', '1'])
    // A first set that is not a plain number is left alone.
    expect(applyRepStep(['8-10', ''], { fromSet: 1, toSet: 2, repStep: -1 })).toEqual(['8-10', ''])
  })
})

describe('weight percentages', async () => {
  const { setSystemsSummary, weightPercentText } = await import('./training')

  it('reads a set’s weight, with the kilos when there is a target', () => {
    expect(weightPercentText(70)).toBe('%70')
    expect(weightPercentText(70, 80)).toBe('%70 (≈56 kg)')
    expect(weightPercentText(85, 61)).toBe('%85 (≈52 kg)')
  })

  it('lists the weights in the coach’s one-line summary', () => {
    expect(setSystemsSummary({ setWeightPercents: [70, 100, null] })).toBe('Ağırlık: %70 / %100 / –')
    expect(setSystemsSummary({ setWeightPercents: [null, null] })).toBe('')
  })
})

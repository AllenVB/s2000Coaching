import { describe, expect, it } from 'vitest'

import { fullMealLayout } from '@/components/nutrition/NutritionPlanEditor'
import type { NutritionPlan } from '@/types/nutrition'

const meal = (id: string, order: number, dayType: 'TRAINING' | 'REST', items: string[]) => ({
  id,
  displayOrder: order,
  name: id,
  timeHint: null,
  note: null,
  kind: 'MEAL' as const,
  dayType,
  items: items.map((itemId, at) => ({
    id: itemId,
    displayOrder: at + 1,
    name: itemId,
    amount: null,
    calories: null,
    proteinG: null,
    carbsG: null,
    fatG: null,
    note: null,
  })),
})

const plan = {
  id: 'p',
  meals: [meal('t1', 1, 'TRAINING', ['a', 'b']), meal('r1', 2, 'REST', ['x']), meal('t2', 3, 'TRAINING', ['c'])],
} as unknown as NutritionPlan

describe('fullMealLayout', () => {
  it('swaps the edited section into the places its blocks held and leaves the others alone', () => {
    const layout = fullMealLayout(plan, [
      { id: 't2', items: ['c', 'a'] },
      { id: 't1', items: ['b'] },
    ])

    expect(layout).toEqual([
      { mealId: 't2', itemIds: ['c', 'a'] },
      { mealId: 'r1', itemIds: ['x'] },
      { mealId: 't1', itemIds: ['b'] },
    ])
  })

  it('sends every meal and every item exactly once', () => {
    const layout = fullMealLayout(plan, [
      { id: 't1', items: ['a', 'b', 'c'] },
      { id: 't2', items: [] },
    ])
    expect(layout.map((entry) => entry.mealId).sort()).toEqual(['r1', 't1', 't2'])
    expect(layout.flatMap((entry) => entry.itemIds).sort()).toEqual(['a', 'b', 'c', 'x'])
  })
})

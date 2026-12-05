import { describe, expect, it } from 'vitest'

import { bodyDistance, buildBodyMesh, muscleAt } from '@/lib/anatomy/body3d'
import { MUSCLES } from '@/lib/muscleMap'

describe('the 3D body', () => {
  const mesh = buildBodyMesh(0.014)
  const count = mesh.positions.length / 3

  it('stands about 1.8 m tall on the ground', () => {
    let low = Infinity, high = -Infinity
    for (let v = 0; v < count; v++) {
      low = Math.min(low, mesh.positions[v * 3 + 1])
      high = Math.max(high, mesh.positions[v * 3 + 1])
    }
    expect(low).toBeGreaterThan(-0.01)
    expect(low).toBeLessThan(0.02)
    expect(high).toBeGreaterThan(1.75)
    expect(high).toBeLessThan(1.8)
  })

  it('is the same on both sides', () => {
    expect(bodyDistance(0.2, 1.2, 0.03)).toBe(bodyDistance(-0.2, 1.2, 0.03))
    expect(muscleAt(0.31, 1.25, 0.04)).toBe(muscleAt(-0.31, 1.25, 0.04))
  })

  it('shows every muscle somewhere on the skin', () => {
    const seen = new Set(mesh.muscles)
    for (let index = 1; index <= MUSCLES.length; index++) expect(seen.has(index), MUSCLES[index - 1].value).toBe(true)
  })

  it('puts the chest at the front and the lats at the back', () => {
    const chest = MUSCLES.findIndex((entry) => entry.value === 'chest') + 1
    const lats = MUSCLES.findIndex((entry) => entry.value === 'lats') + 1
    for (let v = 0; v < count; v++) {
      if (mesh.muscles[v] === chest) expect(mesh.positions[v * 3 + 2]).toBeGreaterThan(0)
      if (mesh.muscles[v] === lats) expect(mesh.positions[v * 3 + 2]).toBeLessThan(0.03)
    }
  })
})

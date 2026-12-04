import { describe, expect, it } from 'vitest'

import { surfaceNets } from '@/lib/anatomy/surfaceNets'

describe('surface nets', () => {
  const sphere = (x: number, y: number, z: number) => Math.hypot(x, y, z) - 0.5
  const mesh = surfaceNets(sphere, [-1, -1, -1], [1, 1, 1], 0.05)
  const count = mesh.positions.length / 3

  it('puts every vertex on the surface, with the normal pointing out', () => {
    expect(count).toBeGreaterThan(500)
    for (let v = 0; v < count; v++) {
      const [x, y, z] = [mesh.positions[v * 3], mesh.positions[v * 3 + 1], mesh.positions[v * 3 + 2]]
      expect(Math.abs(Math.hypot(x, y, z) - 0.5)).toBeLessThan(0.002)
      expect(mesh.normals[v * 3] * x + mesh.normals[v * 3 + 1] * y + mesh.normals[v * 3 + 2] * z).toBeGreaterThan(0.45)
    }
  })

  it('winds every triangle counter-clockwise seen from outside', () => {
    const p = (i: number) => [mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]]
    for (let t = 0; t < mesh.indices.length; t += 3) {
      const [a, b, c] = [p(mesh.indices[t]), p(mesh.indices[t + 1]), p(mesh.indices[t + 2])]
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
      const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
      expect(n[0] * a[0] + n[1] * a[1] + n[2] * a[2]).toBeGreaterThan(0)
    }
  })

  it('closes the surface: every edge is shared by exactly two triangles', () => {
    const edges = new Map<string, number>()
    for (let t = 0; t < mesh.indices.length; t += 3) {
      for (let e = 0; e < 3; e++) {
        const a = mesh.indices[t + e], b = mesh.indices[t + ((e + 1) % 3)]
        const key = a < b ? `${a}-${b}` : `${b}-${a}`
        edges.set(key, (edges.get(key) ?? 0) + 1)
      }
    }
    expect([...edges.values()].every((uses) => uses === 2)).toBe(true)
  })
})

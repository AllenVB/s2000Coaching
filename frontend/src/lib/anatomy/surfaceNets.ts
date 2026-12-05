/** A signed distance: negative inside the shape, positive outside, about the distance to its surface. */
export type Sdf = (x: number, y: number, z: number) => number

export interface SurfaceMesh {
  positions: Float32Array
  normals: Float32Array
  indices: Uint32Array
}

/** How many fine steps one coarse step spans; far from the surface the coarse value stands in for the fine ones. */
const COARSE = 4

/**
 * Turns a signed distance into a smooth triangle mesh by "surface nets": one vertex in every grid cell the surface
 * passes through, at the mean of the points where it crosses the cell's edges, then pulled onto the surface; one quad
 * for every grid edge it crosses, joining the four cells round that edge. Normals come from the distance's gradient,
 * so the mesh shades smoothly. Only the band near the surface is measured exactly — a body is mostly air — which
 * keeps a 9 mm grid over a whole person to a fraction of a second. Faces wind counter-clockwise seen from outside.
 */
export function surfaceNets(sdf: Sdf, min: [number, number, number], max: [number, number, number], step: number): SurfaceMesh {
  const nx = Math.ceil((max[0] - min[0]) / step) + 1
  const ny = Math.ceil((max[1] - min[1]) / step) + 1
  const nz = Math.ceil((max[2] - min[2]) / step) + 1
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k)

  // Coarse samples, then the fine grid: exact near the surface, the coarse value's sign elsewhere.
  const cx = Math.ceil((nx - 1) / COARSE) + 1
  const cy = Math.ceil((ny - 1) / COARSE) + 1
  const cz = Math.ceil((nz - 1) / COARSE) + 1
  const coarse = new Float32Array(cx * cy * cz)
  for (let k = 0; k < cz; k++)
    for (let j = 0; j < cy; j++)
      for (let i = 0; i < cx; i++)
        coarse[i + cx * (j + cy * k)] = sdf(min[0] + i * COARSE * step, min[1] + j * COARSE * step, min[2] + k * COARSE * step)
  // Past this, no fine node round a coarse one can be on the other side of the surface.
  const band = COARSE * step * 1.2
  const values = new Float32Array(nx * ny * nz)
  for (let k = 0; k < nz; k++) {
    const ck = Math.min(cz - 1, Math.round(k / COARSE))
    for (let j = 0; j < ny; j++) {
      const cj = Math.min(cy - 1, Math.round(j / COARSE))
      for (let i = 0; i < nx; i++) {
        const near = coarse[Math.min(cx - 1, Math.round(i / COARSE)) + cx * (cj + cy * ck)]
        values[at(i, j, k)] = Math.abs(near) > band ? near : sdf(min[0] + i * step, min[1] + j * step, min[2] + k * step)
      }
    }
  }

  // One vertex per cell the surface crosses.
  const cellVertex = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1)
  const cellAt = (i: number, j: number, k: number) => i + (nx - 1) * (j + (ny - 1) * k)
  const points: number[] = []
  const corner = new Float32Array(8)
  const EDGES = [
    [0, 1], [2, 3], [4, 5], [6, 7], // along x
    [0, 2], [1, 3], [4, 6], [5, 7], // along y
    [0, 4], [1, 5], [2, 6], [3, 7], // along z
  ]
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let inside = 0
        for (let c = 0; c < 8; c++) {
          corner[c] = values[at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))]
          if (corner[c] < 0) inside++
        }
        if (inside === 0 || inside === 8) continue
        let sx = 0, sy = 0, sz = 0, n = 0
        for (const [a, b] of EDGES) {
          const va = corner[a], vb = corner[b]
          if (va < 0 === vb < 0) continue
          const t = va / (va - vb)
          sx += (a & 1) + t * ((b & 1) - (a & 1))
          sy += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1))
          sz += ((a >> 2) & 1) + t * (((b >> 2) & 1) - ((a >> 2) & 1))
          n++
        }
        cellVertex[cellAt(i, j, k)] = points.length / 3
        points.push(min[0] + (i + sx / n) * step, min[1] + (j + sy / n) * step, min[2] + (k + sz / n) * step)
      }

  // A quad for every grid edge with a sign change, between the four cells round it.
  const quads: number[] = []
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (flip) quads.push(a, d, c, b)
    else quads.push(a, b, c, d)
  }
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const inside = values[at(i, j, k)] < 0
        if (i < nx - 1 && j > 0 && k > 0 && j < ny - 1 && k < nz - 1 && inside !== values[at(i + 1, j, k)] < 0)
          quad(cellVertex[cellAt(i, j - 1, k - 1)], cellVertex[cellAt(i, j, k - 1)], cellVertex[cellAt(i, j, k)], cellVertex[cellAt(i, j - 1, k)], !inside)
        if (j < ny - 1 && i > 0 && k > 0 && i < nx - 1 && k < nz - 1 && inside !== values[at(i, j + 1, k)] < 0)
          quad(cellVertex[cellAt(i - 1, j, k - 1)], cellVertex[cellAt(i - 1, j, k)], cellVertex[cellAt(i, j, k)], cellVertex[cellAt(i, j, k - 1)], !inside)
        if (k < nz - 1 && i > 0 && j > 0 && i < nx - 1 && j < ny - 1 && inside !== values[at(i, j, k + 1)] < 0)
          quad(cellVertex[cellAt(i - 1, j - 1, k)], cellVertex[cellAt(i, j - 1, k)], cellVertex[cellAt(i, j, k)], cellVertex[cellAt(i - 1, j, k)], !inside)
      }

  // Onto the surface, and the normal from the gradient there.
  const count = points.length / 3
  const positions = new Float32Array(points)
  const normals = new Float32Array(count * 3)
  const h = step * 0.25
  for (let v = 0; v < count; v++) {
    let x = positions[v * 3], y = positions[v * 3 + 1], z = positions[v * 3 + 2]
    let gx = 0, gy = 0, gz = 1
    // One step onto the surface along the gradient, then the gradient again there for the normal.
    for (let pass = 0; pass < 2; pass++) {
      gx = sdf(x + h, y, z) - sdf(x - h, y, z)
      gy = sdf(x, y + h, z) - sdf(x, y - h, z)
      gz = sdf(x, y, z + h) - sdf(x, y, z - h)
      const length = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1
      gx /= length; gy /= length; gz /= length
      if (pass === 0) {
        // Never further than half a step: the start is already within its cell.
        const move = Math.max(-step * 0.5, Math.min(step * 0.5, sdf(x, y, z)))
        x -= gx * move; y -= gy * move; z -= gz * move
      }
    }
    positions[v * 3] = x; positions[v * 3 + 1] = y; positions[v * 3 + 2] = z
    normals[v * 3] = gx; normals[v * 3 + 1] = gy; normals[v * 3 + 2] = gz
  }

  // Each quad as two triangles, split along its shorter diagonal.
  const indices = new Uint32Array((quads.length / 4) * 6)
  const dist = (a: number, b: number) =>
    Math.hypot(positions[a * 3] - positions[b * 3], positions[a * 3 + 1] - positions[b * 3 + 1], positions[a * 3 + 2] - positions[b * 3 + 2])
  for (let q = 0, o = 0; q < quads.length; q += 4) {
    const [a, b, c, d] = [quads[q], quads[q + 1], quads[q + 2], quads[q + 3]]
    if (dist(a, c) <= dist(b, d)) indices.set([a, b, c, a, c, d], o)
    else indices.set([a, b, d, b, c, d], o)
    o += 6
  }
  return { positions, normals, indices }
}

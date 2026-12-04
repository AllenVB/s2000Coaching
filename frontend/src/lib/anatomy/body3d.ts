import { MUSCLES, type Muscle } from '@/lib/muscleMap'
import { surfaceNets, type SurfaceMesh } from '@/lib/anatomy/surfaceNets'

/**
 * A man of 1.80 m standing in an A-pose, built from rounded shapes: a frame (head, trunk, limbs) with the muscles laid
 * over it as smooth swellings, so that each one shows as relief and can be coloured on its own. Metres, y up, z towards
 * the viewer, x to the figure's left. Everything is drawn for one side and mirrored (the distance is taken at |x|).
 */

type V3 = [number, number, number]

interface Ellipsoid {
  kind: 'ellipsoid'
  c: V3
  /** Unit axes and the radius along each: across, along, front-to-back. */
  u: V3
  v: V3
  w: V3
  r: V3
}
interface RoundCone {
  kind: 'cone'
  a: V3
  b: V3
  ra: number
  rb: number
}
type Shape = Ellipsoid | RoundCone

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const scale = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s]
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: V3): V3 => scale(a, 1 / Math.hypot(a[0], a[1], a[2]))
const lerp = (a: V3, b: V3, t: number): V3 => add(a, scale(sub(b, a), t))

/** An ellipsoid with its axes along x, y and z. */
function blob(c: V3, r: V3): Ellipsoid {
  return { kind: 'ellipsoid', c, u: [1, 0, 0], v: [0, 1, 0], w: [0, 0, 1], r }
}

/**
 * An ellipsoid lying along a bone from `a` to `b`, centred `t` of the way along and pushed `front` metres towards the
 * front of the limb (negative: towards the back). Radii: across the limb, along it, front to back.
 */
function onBone(a: V3, b: V3, t: number, front: number, r: V3): Ellipsoid {
  const along = unit(sub(b, a))
  const forward = unit(sub([0, 0, 1], scale(along, along[2])))
  const across = cross(along, forward)
  return { kind: 'ellipsoid', c: add(lerp(a, b, t), scale(forward, front)), u: across, v: along, w: forward, r }
}

function cone(a: V3, b: V3, ra: number, rb: number): RoundCone {
  return { kind: 'cone', a, b, ra, rb }
}

// The frame's joints (left side; the right is its mirror).
const SHOULDER: V3 = [0.185, 1.415, -0.01]
const ELBOW: V3 = [0.305, 1.152, -0.015]
const WRIST: V3 = [0.392, 0.925, 0.025]
const HAND_END: V3 = [0.425, 0.76, 0.035]
const HIP: V3 = [0.095, 0.925, 0]
const KNEE: V3 = [0.105, 0.5, 0.012]
const ANKLE: V3 = [0.11, 0.085, -0.01]

/** The frame: no muscle of its own. Joined with a generous blend so the trunk flows into the limbs. */
const FRAME: Shape[] = [
  blob([0, 1.675, 0.005], [0.078, 0.105, 0.095]), // head
  blob([0, 1.605, 0.03], [0.056, 0.05, 0.062]), // jaw
  cone([0, 1.47, -0.01], [0, 1.6, 0], 0.056, 0.05), // neck
  blob([0, 1.285, -0.008], [0.148, 0.175, 0.105]), // rib cage
  blob([0, 1.4, -0.015], [0.165, 0.07, 0.085]), // shoulder girdle
  blob([0, 1.08, 0], [0.125, 0.15, 0.09]), // waist
  blob([0, 0.93, -0.01], [0.155, 0.1, 0.105]), // pelvis
  cone(SHOULDER, ELBOW, 0.046, 0.037), // upper arm
  cone(ELBOW, WRIST, 0.039, 0.026), // forearm
  onBone(WRIST, HAND_END, 0.5, 0, [0.02, 0.085, 0.042]), // hand
  cone(HIP, KNEE, 0.088, 0.054), // thigh
  cone(KNEE, ANKLE, 0.051, 0.034), // shin
  blob([0.105, 0.5, 0.045], [0.034, 0.04, 0.024]), // knee cap
  blob([0.115, 0.035, 0.045], [0.044, 0.034, 0.112]), // foot
]

/** The muscles, each a swelling on the frame. A muscle may have several pieces (the abs' blocks). */
const MUSCLE_SHAPES: [Muscle, Shape][] = [
  ['chest', blob([0.072, 1.315, 0.074], [0.082, 0.062, 0.042])],
  ['chest', blob([0.06, 1.36, 0.068], [0.07, 0.035, 0.035])],
  ['frontDelts', blob([0.2, 1.4, 0.035], [0.042, 0.07, 0.04])],
  ['sideDelts', blob([0.226, 1.392, -0.006], [0.04, 0.075, 0.045])],
  ['rearDelts', blob([0.2, 1.4, -0.05], [0.042, 0.068, 0.038])],
  ['trapezius', blob([0.085, 1.465, -0.035], [0.085, 0.04, 0.045])],
  ['trapezius', blob([0, 1.33, -0.085], [0.072, 0.13, 0.035])],
  ['lats', blob([0.113, 1.22, -0.058], [0.066, 0.135, 0.05])],
  ['upperBack', blob([0.075, 1.35, -0.088], [0.05, 0.065, 0.03])],
  ['lowerBack', cone([0.034, 0.98, -0.083], [0.034, 1.19, -0.083], 0.032, 0.025)],
  ['abs', blob([0, 1.1, 0.068], [0.066, 0.155, 0.035])],
  ...[1.19, 1.115, 1.04].map((y): [Muscle, Shape] => ['abs', blob([0.032, y, 0.081], [0.029, 0.031, 0.02])]),
  ['obliques', blob([0.112, 1.09, 0.022], [0.042, 0.11, 0.07])],
  ['biceps', onBone(SHOULDER, ELBOW, 0.55, 0.022, [0.034, 0.085, 0.033])],
  ['triceps', onBone(SHOULDER, ELBOW, 0.45, -0.028, [0.036, 0.1, 0.034])],
  ['forearm', onBone(ELBOW, WRIST, 0.3, 0.004, [0.04, 0.085, 0.037])],
  ['glutes', blob([0.075, 0.905, -0.07], [0.085, 0.095, 0.065])],
  ['abductors', blob([0.155, 0.94, -0.005], [0.038, 0.07, 0.05])],
  ['quadriceps', onBone(HIP, KNEE, 0.52, 0.03, [0.06, 0.18, 0.05])],
  ['quadriceps', blob([0.075, 0.575, 0.04], [0.037, 0.06, 0.035])],
  ['hamstrings', onBone(HIP, KNEE, 0.5, -0.035, [0.055, 0.17, 0.048])],
  ['adductors', blob([0.055, 0.8, 0.005], [0.04, 0.12, 0.05])],
  ['calves', onBone(KNEE, ANKLE, 0.27, -0.03, [0.045, 0.1, 0.042])],
]

const FRAME_BLEND = 0.06
const MUSCLE_BLEND = 0.025
/** Skin within this of a muscle's own shape takes some of its colour, fading out towards the far end. */
const MUSCLE_REACH = 0.016
const FULL_COLOUR = 0.004
/** Where two muscles meet, their colours run into each other over about this much. */
const MEETING = 0.012

function distance(shape: Shape, x: number, y: number, z: number): number {
  if (shape.kind === 'ellipsoid') {
    const px = x - shape.c[0], py = y - shape.c[1], pz = z - shape.c[2]
    const lx = (px * shape.u[0] + py * shape.u[1] + pz * shape.u[2]) / shape.r[0]
    const ly = (px * shape.v[0] + py * shape.v[1] + pz * shape.v[2]) / shape.r[1]
    const lz = (px * shape.w[0] + py * shape.w[1] + pz * shape.w[2]) / shape.r[2]
    const k0 = Math.sqrt(lx * lx + ly * ly + lz * lz)
    const mx = lx / shape.r[0], my = ly / shape.r[1], mz = lz / shape.r[2]
    const k1 = Math.sqrt(mx * mx + my * my + mz * mz)
    return k1 === 0 ? -Math.min(...shape.r) : (k0 * (k0 - 1)) / k1
  }
  // A cone with rounded ends (Íñigo Quílez's exact distance).
  const ba = sub(shape.b, shape.a)
  const l2 = dot(ba, ba)
  const rr = shape.ra - shape.rb
  const a2 = l2 - rr * rr
  const il2 = 1 / l2
  const pa: V3 = [x - shape.a[0], y - shape.a[1], z - shape.a[2]]
  const yy = dot(pa, ba)
  const zz = yy - l2
  const xv = sub(scale(pa, l2), scale(ba, yy))
  const x2 = dot(xv, xv)
  const y2 = yy * yy * l2
  const z2 = zz * zz * l2
  const k = Math.sign(rr) * rr * rr * x2
  if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - shape.rb
  if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - shape.ra
  return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - shape.ra
}

/** A sphere round each shape: nothing of the shape is nearer than the distance to this sphere. */
interface Bound {
  shape: Shape
  c: V3
  r: number
}

function bound(shape: Shape): Bound {
  if (shape.kind === 'ellipsoid') return { shape, c: shape.c, r: Math.max(...shape.r) }
  const half = Math.sqrt(dot(sub(shape.b, shape.a), sub(shape.b, shape.a))) / 2
  return { shape, c: lerp(shape.a, shape.b, 0.5), r: half + Math.max(shape.ra, shape.rb) }
}

const FRAME_BOUNDS = FRAME.map(bound)
const MUSCLE_BOUNDS = MUSCLE_SHAPES.map(([muscle, shape]) => ({ muscle, ...bound(shape) }))

function outside(b: Bound, x: number, y: number, z: number): number {
  const dx = x - b.c[0], dy = y - b.c[1], dz = z - b.c[2]
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - b.r
}

function smoothMin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

/** The body's signed distance. */
export function bodyDistance(x: number, y: number, z: number): number {
  const ax = Math.abs(x)
  let d = Infinity
  // A shape further away than the blend reaches cannot change the result, and its bounding sphere says so cheaply.
  for (const b of FRAME_BOUNDS) {
    if (outside(b, ax, y, z) > d + FRAME_BLEND) continue
    const e = distance(b.shape, ax, y, z)
    d = d === Infinity ? e : smoothMin(d, e, FRAME_BLEND)
  }
  if (d === Infinity) {
    // Far from everything: the nearest bounding sphere is distance enough.
    for (const b of FRAME_BOUNDS) d = Math.min(d, outside(b, ax, y, z))
    return d
  }
  for (const b of MUSCLE_BOUNDS) {
    if (outside(b, ax, y, z) > d + MUSCLE_BLEND) continue
    d = smoothMin(d, distance(b.shape, ax, y, z), MUSCLE_BLEND)
  }
  return d
}

/** Which muscle a point of the skin belongs to: its index in {@link MUSCLES} plus one, or 0 for none. */
export function muscleAt(x: number, y: number, z: number): number {
  return skinAt(x, y, z).first
}

/**
 * How a point of the skin is coloured: its nearest muscle and the next nearest (indices in {@link MUSCLES} plus one, 0
 * for none), how far it leans towards the second (0 to ½, ½ where they meet), and how much muscle colour it takes at
 * all (1 on the muscle, fading to 0 on bare skin). Blending these instead of switching keeps every edge soft.
 */
export function skinAt(x: number, y: number, z: number): { first: number; second: number; lean: number; cover: number } {
  const ax = Math.abs(x)
  let d1 = Infinity, d2 = Infinity
  let m1: Muscle | null = null, m2: Muscle | null = null
  for (const { muscle, shape, ...b } of MUSCLE_BOUNDS) {
    if (outside({ shape, ...b }, ax, y, z) > Math.min(d2, MUSCLE_REACH + MEETING)) continue
    const d = distance(shape, ax, y, z)
    if (muscle === m1) {
      d1 = Math.min(d1, d)
    } else if (d < d1) {
      if (m1 !== null) {
        d2 = d1
        m2 = m1
      }
      d1 = d
      m1 = muscle
    } else if (muscle === m2) {
      d2 = Math.min(d2, d)
    } else if (d < d2) {
      d2 = d
      m2 = muscle
    }
  }
  const index = (muscle: Muscle | null) => (muscle ? MUSCLES.findIndex((entry) => entry.value === muscle) + 1 : 0)
  const t = Math.min(1, Math.max(0, (MUSCLE_REACH - d1) / (MUSCLE_REACH - FULL_COLOUR)))
  const cover = m1 ? t * t * (3 - 2 * t) : 0
  const lean = m2 ? 0.5 * Math.max(0, 1 - (d2 - d1) / MEETING) : 0
  return { first: cover > 0 ? index(m1) : 0, second: lean > 0 ? index(m2) : 0, lean, cover }
}

export interface BodyMesh extends SurfaceMesh {
  /** Per vertex: the nearest muscle's index in {@link MUSCLES} plus one, 0 for skin that is no muscle. */
  muscles: Uint8Array
  /** Per vertex: the next nearest muscle, the same way. */
  seconds: Uint8Array
  /** Per vertex, 0–255: how far the colour leans to the second muscle (128 = half way). */
  leans: Uint8Array
  /** Per vertex, 0–255: how much muscle colour the skin takes. */
  covers: Uint8Array
}

/** The figure as a mesh; `step` is the grid size in metres (smaller is finer and slower). */
export function buildBodyMesh(step = 0.01): BodyMesh {
  const mesh = surfaceNets(bodyDistance, [-0.48, -0.02, -0.2], [0.48, 1.8, 0.2], step)
  const count = mesh.positions.length / 3
  const muscles = new Uint8Array(count)
  const seconds = new Uint8Array(count)
  const leans = new Uint8Array(count)
  const covers = new Uint8Array(count)
  for (let v = 0; v < count; v++) {
    const skin = skinAt(mesh.positions[v * 3], mesh.positions[v * 3 + 1], mesh.positions[v * 3 + 2])
    muscles[v] = skin.first
    seconds[v] = skin.second
    leans[v] = Math.round(skin.lean * 255)
    covers[v] = Math.round(skin.cover * 255)
  }
  return { ...mesh, muscles, seconds, leans, covers }
}

import { MUSCLES, type Muscle } from '@/lib/muscleMap'
import { surfaceNets, type SurfaceMesh } from '@/lib/anatomy/surfaceNets'

/**
 * An athletic man of 1.80 m standing with his arms a little away from his sides, drawn the way an anatomy figure is:
 * the muscles laid bare as separate swellings over a frame, each with the direction its fibres run, the tendons and
 * sheets of fascia between them marked out, and the head as skin. Metres, y up, z towards the viewer, x to the
 * figure's left. Everything is drawn for one side and mirrored (the distance is taken at |x|).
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
 * An ellipsoid lying along a bone from `a` to `b`, centred `t` of the way along, pushed `front` metres towards the
 * front of the limb (negative: the back) and `out` metres away from the body's middle (negative: towards it).
 * Radii: across the limb, along it, front to back.
 */
function onBone(a: V3, b: V3, t: number, front: number, r: V3, out = 0): Ellipsoid {
  const along = unit(sub(b, a))
  const forward = unit(sub([0, 0, 1], scale(along, along[2])))
  const across = cross(along, forward) // points towards the middle for a limb hanging down on the left
  return {
    kind: 'ellipsoid',
    c: add(add(lerp(a, b, t), scale(forward, front)), scale(across, -out)),
    u: across,
    v: along,
    w: forward,
    r,
  }
}

function cone(a: V3, b: V3, ra: number, rb: number): RoundCone {
  return { kind: 'cone', a, b, ra, rb }
}

// The frame's joints (left side; the right is its mirror).
const SHOULDER: V3 = [0.188, 1.418, -0.012]
const ELBOW: V3 = [0.268, 1.135, -0.022]
const WRIST: V3 = [0.33, 0.893, 0.018]
const HAND_END: V3 = [0.352, 0.722, 0.03]
const HIP: V3 = [0.095, 0.93, 0]
const KNEE: V3 = [0.108, 0.5, 0.012]
const ANKLE: V3 = [0.113, 0.085, -0.012]

/** Where fibres run to: the pectoral's and the lat's tendon at the arm pit, the deltoid's on the upper arm. */
const PEC_INSERTION: V3 = [0.19, 1.37, 0.035]
const LAT_INSERTION: V3 = [0.175, 1.335, -0.012]
const DELT_INSERTION: V3 = [0.248, 1.27, -0.005]

/** The frame: no muscle of its own. Joined with a generous blend so the trunk flows into the limbs. */
const FRAME: Shape[] = [
  // Head.
  blob([0, 1.69, -0.008], [0.074, 0.097, 0.09]), // cranium
  blob([0, 1.712, 0.058], [0.058, 0.035, 0.03]), // forehead
  blob([0, 1.617, 0.03], [0.054, 0.047, 0.054]), // jaw
  blob([0, 1.586, 0.066], [0.024, 0.02, 0.02]), // chin
  cone([0, 1.46, -0.014], [0, 1.6, -0.012], 0.061, 0.054), // neck
  // Trunk.
  blob([0, 1.285, -0.012], [0.143, 0.17, 0.103]), // rib cage
  blob([0, 1.405, -0.016], [0.158, 0.058, 0.08]), // shoulder girdle
  blob([0, 1.075, 0], [0.118, 0.15, 0.086]), // waist
  blob([0, 0.935, -0.01], [0.148, 0.1, 0.1]), // pelvis
  // Arms.
  cone(SHOULDER, ELBOW, 0.045, 0.035),
  cone(ELBOW, WRIST, 0.036, 0.023),
  onBone(WRIST, HAND_END, 0.28, 0, [0.018, 0.05, 0.04]), // palm
  // Legs.
  cone(HIP, KNEE, 0.09, 0.054),
  cone(KNEE, ANKLE, 0.05, 0.03),
  blob([0.108, 0.5, 0.046], [0.033, 0.038, 0.022]), // knee cap
  blob([0.118, 0.035, 0.05], [0.042, 0.034, 0.1]), // foot
  blob([0.113, 0.04, -0.032], [0.03, 0.036, 0.034]), // heel
  blob([0.124, 0.018, 0.128], [0.041, 0.018, 0.036]), // toes
]

const HAND_AXIS = unit(sub(HAND_END, WRIST))
const KNUCKLES = lerp(WRIST, HAND_END, 0.5)

/** A finger from its knuckle, `offset` towards the thumb, curling a little towards the palm (the palm faces the thigh). */
function finger(offset: number, length: number): RoundCone {
  const base = add(KNUCKLES, [0, 0, offset])
  return cone(base, add(add(base, scale(HAND_AXIS, length)), [-0.014, 0, 0.004]), 0.0096, 0.0074)
}

/** Small features joined with a tight blend, so they keep their shape: the face, the ears and the fingers. */
const DETAIL: Shape[] = [
  blob([0.028, 1.699, 0.08], [0.028, 0.011, 0.014]), // brow
  blob([0.046, 1.664, 0.066], [0.022, 0.016, 0.02]), // cheekbone
  blob([0.046, 1.618, 0.004], [0.017, 0.032, 0.03]), // angle of the jaw
  cone([0, 1.688, 0.09], [0, 1.657, 0.106], 0.008, 0.0105), // nose
  blob([0.01, 1.655, 0.097], [0.009, 0.007, 0.008]), // wing of the nose
  blob([0, 1.634, 0.091], [0.02, 0.006, 0.009]), // upper lip
  blob([0, 1.621, 0.089], [0.017, 0.006, 0.009]), // lower lip
  blob([0.031, 1.681, 0.084], [0.012, 0.009, 0.011]), // eye
  blob([0.076, 1.668, -0.008], [0.011, 0.027, 0.018]), // ear
  finger(0.021, 0.07), // index
  finger(0.006, 0.08), // middle
  finger(-0.009, 0.074), // ring
  finger(-0.023, 0.062), // little
  cone(add(WRIST, [-0.004, -0.028, 0.03]), add(WRIST, [-0.016, -0.085, 0.045]), 0.011, 0.0075), // thumb
]

/** Hollows cut into the frame: the eye sockets. */
const CARVED: Shape[] = [blob([0.031, 1.683, 0.101], [0.016, 0.011, 0.01])]

/** How a muscle's fibres run: along a direction, or converging on a point (a fan, like the pectoral's). */
type Fibre = V3 | { toward: V3 }

interface MusclePart {
  /** The muscle on the map it counts towards, or null for one the map does not track (shown, never coloured). */
  muscle: Muscle | null
  /** The muscle's own name: a seam runs wherever two different ones meet. */
  part: string
  shape: Shape
  fibre: Fibre
}

const UP: V3 = [0, 1, 0]

function along(a: V3, b: V3): V3 {
  return unit(sub(b, a))
}

/** A muscle shaped as a round cone, its fibres running from one end to the other. */
function strap(muscle: Muscle | null, part: string, a: V3, b: V3, ra: number, rb: number): MusclePart {
  return { muscle, part, shape: cone(a, b, ra, rb), fibre: along(a, b) }
}

/** Every muscle shown, each with the direction its fibres run. */
const MUSCLE_PARTS: MusclePart[] = [
  // Neck.
  strap(null, 'sternocleidomastoid', [0.054, 1.632, -0.018], [0.017, 1.452, 0.056], 0.016, 0.012),
  // Chest.
  { muscle: 'chest', part: 'pec', shape: blob([0.07, 1.312, 0.077], [0.08, 0.06, 0.04]), fibre: { toward: PEC_INSERTION } },
  { muscle: 'chest', part: 'pec', shape: blob([0.068, 1.374, 0.068], [0.07, 0.032, 0.03]), fibre: { toward: PEC_INSERTION } },
  { muscle: 'chest', part: 'pec', shape: cone([0.125, 1.34, 0.066], PEC_INSERTION, 0.03, 0.017), fibre: { toward: PEC_INSERTION } },
  // Shoulders.
  { muscle: 'frontDelts', part: 'delt-front', shape: blob([0.204, 1.392, 0.036], [0.042, 0.078, 0.036]), fibre: { toward: DELT_INSERTION } },
  { muscle: 'sideDelts', part: 'delt-side', shape: blob([0.23, 1.39, -0.006], [0.038, 0.085, 0.045]), fibre: { toward: DELT_INSERTION } },
  { muscle: 'sideDelts', part: 'delt-side', shape: cone([0.236, 1.35, -0.004], DELT_INSERTION, 0.03, 0.013), fibre: { toward: DELT_INSERTION } },
  { muscle: 'rearDelts', part: 'delt-rear', shape: blob([0.203, 1.392, -0.05], [0.041, 0.076, 0.036]), fibre: { toward: DELT_INSERTION } },
  // Back.
  { muscle: 'trapezius', part: 'trap', shape: blob([0.078, 1.48, -0.032], [0.08, 0.045, 0.045]), fibre: { toward: [0.19, 1.445, -0.02] } },
  { muscle: 'trapezius', part: 'trap', shape: cone([0.03, 1.535, -0.028], [0.17, 1.452, -0.02], 0.028, 0.019), fibre: along([0.03, 1.535, -0.028], [0.17, 1.452, -0.02]) },
  { muscle: 'trapezius', part: 'trap', shape: blob([0.066, 1.385, -0.08], [0.088, 0.05, 0.022]), fibre: [1, 0, 0] },
  { muscle: 'trapezius', part: 'trap', shape: blob([0.034, 1.27, -0.09], [0.05, 0.125, 0.022]), fibre: { toward: [0.13, 1.39, -0.08] } },
  { muscle: 'upperBack', part: 'infraspinatus', shape: blob([0.1, 1.315, -0.076], [0.052, 0.05, 0.02]), fibre: { toward: [0.19, 1.4, -0.04] } },
  strap('upperBack', 'teres', [0.122, 1.262, -0.072], [0.18, 1.33, -0.04], 0.018, 0.015),
  { muscle: 'lats', part: 'lat', shape: blob([0.118, 1.21, -0.05], [0.074, 0.13, 0.032]), fibre: { toward: LAT_INSERTION } },
  { muscle: 'lats', part: 'lat', shape: blob([0.072, 1.11, -0.07], [0.064, 0.072, 0.022]), fibre: { toward: LAT_INSERTION } },
  strap('lowerBack', 'erector', [0.032, 0.97, -0.085], [0.034, 1.23, -0.08], 0.03, 0.021),
  // Front of the trunk.
  ...[
    [1.272, 0.048],
    [1.232, 0.044],
    [1.192, 0.04],
  ].map(([y, z]): MusclePart => ({ muscle: null, part: 'serratus', shape: blob([0.134, y, z - 0.012], [0.016, 0.013, 0.016]), fibre: [-0.2, 0.3, -1] })),
  { muscle: 'abs', part: 'abs', shape: blob([0, 1.1, 0.068], [0.066, 0.155, 0.035]), fibre: UP },
  ...[1.2, 1.125, 1.05].map((y): MusclePart => ({ muscle: 'abs', part: 'abs', shape: blob([0.032, y, 0.081], [0.03, 0.032, 0.02]), fibre: UP })),
  { muscle: 'abs', part: 'abs', shape: blob([0.03, 0.975, 0.076], [0.03, 0.045, 0.019]), fibre: UP },
  { muscle: 'obliques', part: 'oblique', shape: blob([0.108, 1.08, 0.012], [0.05, 0.11, 0.064]), fibre: [-0.5, -0.8, 0.3] },
  // Arms.
  { muscle: 'biceps', part: 'biceps', shape: onBone(SHOULDER, ELBOW, 0.55, 0.024, [0.032, 0.09, 0.032]), fibre: along(SHOULDER, ELBOW) },
  { muscle: 'biceps', part: 'brachialis', shape: onBone(SHOULDER, ELBOW, 0.76, 0.004, [0.023, 0.05, 0.024], 0.02), fibre: along(SHOULDER, ELBOW) },
  { muscle: 'triceps', part: 'triceps-long', shape: onBone(SHOULDER, ELBOW, 0.44, -0.03, [0.028, 0.1, 0.03], -0.008), fibre: along(SHOULDER, ELBOW) },
  { muscle: 'triceps', part: 'triceps-lateral', shape: onBone(SHOULDER, ELBOW, 0.4, -0.021, [0.025, 0.08, 0.027], 0.02), fibre: along(SHOULDER, ELBOW) },
  { muscle: 'forearm', part: 'brachioradialis', shape: onBone(ELBOW, WRIST, 0.24, 0.012, [0.025, 0.08, 0.025], 0.02), fibre: along(ELBOW, WRIST) },
  { muscle: 'forearm', part: 'flexors', shape: onBone(ELBOW, WRIST, 0.32, 0.01, [0.029, 0.09, 0.028], -0.012), fibre: along(ELBOW, WRIST) },
  { muscle: 'forearm', part: 'extensors', shape: onBone(ELBOW, WRIST, 0.32, -0.011, [0.026, 0.09, 0.026], 0.011), fibre: along(ELBOW, WRIST) },
  // Hips.
  { muscle: 'glutes', part: 'glute', shape: blob([0.075, 0.9, -0.07], [0.085, 0.095, 0.064]), fibre: { toward: [0.17, 0.82, -0.03] } },
  { muscle: 'abductors', part: 'glute-medius', shape: blob([0.14, 0.965, -0.034], [0.045, 0.055, 0.05]), fibre: { toward: [0.165, 0.87, 0] } },
  { muscle: 'abductors', part: 'tfl', shape: blob([0.15, 0.9, 0.03], [0.028, 0.058, 0.028]), fibre: UP },
  // Thighs.
  { muscle: 'quadriceps', part: 'rectus-femoris', shape: onBone(HIP, KNEE, 0.45, 0.047, [0.038, 0.2, 0.033]), fibre: along(HIP, KNEE) },
  { muscle: 'quadriceps', part: 'vastus-lateralis', shape: onBone(HIP, KNEE, 0.5, 0.004, [0.049, 0.19, 0.052], 0.04), fibre: along(HIP, KNEE) },
  { muscle: 'quadriceps', part: 'vastus-medialis', shape: onBone(HIP, KNEE, 0.8, 0.02, [0.038, 0.07, 0.038], -0.03), fibre: along([0.05, 0.72, 0], KNEE) },
  strap(null, 'sartorius', [0.12, 0.95, 0.07], [0.068, 0.53, 0.002], 0.013, 0.011),
  { muscle: 'adductors', part: 'adductor', shape: blob([0.05, 0.8, 0.008], [0.04, 0.12, 0.05]), fibre: along([0.02, 0.9, 0], [0.1, 0.62, 0]) },
  { muscle: 'hamstrings', part: 'biceps-femoris', shape: onBone(HIP, KNEE, 0.5, -0.04, [0.035, 0.17, 0.04], 0.025), fibre: along(HIP, KNEE) },
  { muscle: 'hamstrings', part: 'semitendinosus', shape: onBone(HIP, KNEE, 0.5, -0.04, [0.035, 0.17, 0.04], -0.02), fibre: along(HIP, KNEE) },
  // Lower legs.
  { muscle: 'calves', part: 'gastrocnemius-medial', shape: onBone(KNEE, ANKLE, 0.27, -0.035, [0.029, 0.1, 0.034], -0.017), fibre: along(KNEE, ANKLE) },
  { muscle: 'calves', part: 'gastrocnemius-lateral', shape: onBone(KNEE, ANKLE, 0.25, -0.032, [0.026, 0.09, 0.03], 0.019), fibre: along(KNEE, ANKLE) },
  { muscle: 'calves', part: 'soleus', shape: onBone(KNEE, ANKLE, 0.47, -0.018, [0.04, 0.12, 0.028]), fibre: along(KNEE, ANKLE) },
  { muscle: null, part: 'tibialis', shape: onBone(KNEE, ANKLE, 0.35, 0.026, [0.021, 0.15, 0.02], 0.017), fibre: along(KNEE, ANKLE) },
  { muscle: null, part: 'peroneus', shape: onBone(KNEE, ANKLE, 0.4, 0, [0.017, 0.13, 0.019], 0.034), fibre: along(KNEE, ANKLE) },
]

/**
 * Tendons and sheets of fascia: the pale, smooth parts between and at the ends of the muscles. Skin inside one of these
 * shapes is drawn as tendon whatever lies under it.
 */
const TENDONS: [Shape, number][] = [
  [blob([0, 1.12, 0.09], [0.006, 0.19, 0.06]), 1], // the line down the middle of the abs
  ...[1.163, 1.088, 1.013].map((y): [Shape, number] => [blob([0.032, y, 0.09], [0.034, 0.0045, 0.05]), 0.9]), // across the abs
  [blob([0, 1.34, 0.09], [0.012, 0.07, 0.06]), 0.9], // breastbone
  [cone([0.02, 1.452, 0.065], [0.17, 1.462, 0.018], 0.008, 0.008), 0.8], // collarbone
  [blob([0, 1.25, -0.1], [0.005, 0.25, 0.05]), 0.9], // spine
  [blob([0, 0.99, -0.095], [0.036, 0.07, 0.05]), 0.85], // low back fascia
  [blob([0, 1.462, -0.07], [0.02, 0.028, 0.04]), 0.75], // base of the neck
  [cone(lerp(ELBOW, WRIST, 0.86), add(WRIST, [0, -0.01, 0]), 0.032, 0.029), 0.5], // wrist
  [onBone(WRIST, HAND_END, 0.55, 0, [0.04, 0.13, 0.07]), 0.45], // hand
  [onBone(SHOULDER, ELBOW, 0.84, -0.034, [0.018, 0.07, 0.016]), 0.3], // triceps tendon and the point of the elbow
  [cone(add(KNEE, [0, 0.03, 0.048]), add(KNEE, [0, -0.065, 0.04]), 0.016, 0.012), 0.75], // knee cap and its tendon
  [cone([0.17, 0.86, -0.004], [0.155, 0.53, 0], 0.013, 0.011), 0.55], // band down the outside of the thigh
  [cone(add(lerp(KNEE, ANKLE, 0.6), [0, 0, -0.036]), add(ANKLE, [0, -0.02, -0.04]), 0.019, 0.014), 0.85], // Achilles tendon
  [blob(ANKLE, [0.048, 0.04, 0.06]), 0.5], // ankle
  [blob([0.118, 0.03, 0.06], [0.06, 0.05, 0.13]), 0.42], // foot
]

/** Below the chin it is muscle; above, the skin of the head. */
const SKIN_FROM = 1.572
const SKIN_FULL = 1.596

const FRAME_BLEND = 0.055
const DETAIL_BLEND = 0.008
const MUSCLE_BLEND = 0.02
const CARVE_BLEND = 0.01
/** Skin within this of a mapped muscle's own shape takes some of its colour, fading out towards the far end. */
const MUSCLE_REACH = 0.016
const FULL_COLOUR = 0.004
/** Where two mapped muscles meet, their colours run into each other over about this much. */
const MEETING = 0.012
/** How wide the dark seam between two muscles is. */
const SEAM = 0.016
/** How far a tendon's edge fades into the muscle round it. */
const TENDON_EDGE = 0.004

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

/** How far off a point stands in for parallel fibres: far enough that the lines through it barely spread. */
const FAR = 10

/**
 * A muscle's fibres as lines through one point: the point they converge on (a fan), or for parallel fibres a point far
 * back along them. With the point goes a reference distance, the muscle's own distance from it, at which the shader
 * spaces the fibres as it should. Both work out the same way in the shader, and a point is the same for every vertex
 * of a muscle, so it interpolates exactly where a direction would not.
 */
function fibreSource(part: MusclePart): { point: V3; reach: number } {
  const centre = part.shape.kind === 'ellipsoid' ? part.shape.c : lerp(part.shape.a, part.shape.b, 0.5)
  if (Array.isArray(part.fibre)) return { point: sub(centre, scale(unit(part.fibre), FAR)), reach: FAR }
  const to = sub(centre, part.fibre.toward)
  return { point: part.fibre.toward, reach: Math.max(0.03, Math.hypot(to[0], to[1], to[2])) }
}

const FRAME_BOUNDS = FRAME.map(bound)
const DETAIL_BOUNDS = DETAIL.map(bound)
const CARVED_BOUNDS = CARVED.map(bound)
const TENDON_BOUNDS = TENDONS.map(([shape, strength]) => ({ ...bound(shape), strength }))
const PART_BOUNDS = MUSCLE_PARTS.map((part) => ({ ...part, ...bound(part.shape), source: fibreSource(part) }))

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
  for (const b of DETAIL_BOUNDS) {
    if (outside(b, ax, y, z) > d + DETAIL_BLEND) continue
    d = smoothMin(d, distance(b.shape, ax, y, z), DETAIL_BLEND)
  }
  for (const b of PART_BOUNDS) {
    if (outside(b, ax, y, z) > d + MUSCLE_BLEND) continue
    d = smoothMin(d, distance(b.shape, ax, y, z), MUSCLE_BLEND)
  }
  for (const b of CARVED_BOUNDS) {
    if (outside(b, ax, y, z) > CARVE_BLEND) continue
    d = -smoothMin(-d, distance(b.shape, ax, y, z), CARVE_BLEND)
  }
  return d
}

/** Which muscle a point of the skin belongs to: its index in {@link MUSCLES} plus one, or 0 for none. */
export function muscleAt(x: number, y: number, z: number): number {
  return skinAt(x, y, z).first
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}


export interface Skin {
  /** The nearest mapped muscle: its index in {@link MUSCLES} plus one, 0 for none. */
  first: number
  /** The next nearest mapped muscle, the same way. */
  second: number
  /** How far the colour leans to the second (0 to ½, ½ where they meet). */
  lean: number
  /** How much mapped-muscle colour the point takes at all (1 on the muscle, fading to 0 off it). */
  cover: number
  /** 0–1: how much of a tendon or sheet of fascia it is. */
  tendon: number
  /** 0–1: how near it is to the seam between two muscles. */
  seam: number
  /** The point the nearest muscle's fibres run through (see {@link fibreSource}) and its reference distance. */
  fibre: [number, number, number, number]
}

/**
 * How a point of the skin is drawn. Blending the colours of the nearest two muscles instead of switching keeps every
 * edge soft; the seam and the tendons are drawn over that.
 */
export function skinAt(x: number, y: number, z: number): Skin {
  const ax = Math.abs(x)
  // Nearest two mapped muscles, for the colour.
  let d1 = Infinity, d2 = Infinity
  let m1: Muscle | null = null, m2: Muscle | null = null
  // Nearest two muscles of any kind, told apart by their own names, for the seam and the fibres.
  let p1 = Infinity, p2 = Infinity
  let n1: (typeof PART_BOUNDS)[number] | null = null
  let n2: string | null = null
  const reach = MUSCLE_REACH + MEETING
  for (const entry of PART_BOUNDS) {
    if (outside(entry, ax, y, z) > Math.max(Math.min(d2, reach), Math.min(p2, reach))) continue
    const d = distance(entry.shape, ax, y, z)
    if (entry.part === n1?.part) {
      if (d < p1) {
        p1 = d
        n1 = entry
      }
    } else if (d < p1) {
      p2 = p1
      n2 = n1?.part ?? null
      p1 = d
      n1 = entry
    } else if (entry.part === n2) {
      p2 = Math.min(p2, d)
    } else if (d < p2) {
      p2 = d
      n2 = entry.part
    }
    const muscle = entry.muscle
    if (!muscle) continue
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
  // A mapped muscle colours the skin only where no unmapped one lies over it.
  const own = smooth(1 - (d1 - p1) / MEETING)
  const cover = m1 ? smooth((MUSCLE_REACH - d1) / (MUSCLE_REACH - FULL_COLOUR)) * own : 0
  const lean = m2 ? 0.5 * Math.max(0, 1 - (d2 - d1) / MEETING) : 0
  const seam = n2 !== null && p1 < MUSCLE_REACH ? smooth(1 - (p2 - p1) / SEAM) : 0

  let tendon = 0
  for (const b of TENDON_BOUNDS) {
    if (outside(b, ax, y, z) > TENDON_EDGE) continue
    tendon = Math.max(tendon, smooth(0.5 - distance(b.shape, ax, y, z) / TENDON_EDGE) * b.strength)
  }

  const source = n1?.source ?? { point: [ax, y - FAR, z], reach: FAR }
  // The right side is the left's mirror, and so are its fibres.
  const fibre: Skin['fibre'] = [x < 0 ? -source.point[0] : source.point[0], source.point[1], source.point[2], source.reach]
  return { first: cover > 0 ? index(m1) : 0, second: lean > 0 ? index(m2) : 0, lean, cover, tendon, seam, fibre }
}

/** Where the head's skin begins: below this height it is muscle, fully skin a little above. */
export const HEAD_SKIN = { from: SKIN_FROM, full: SKIN_FULL }

export interface BodyMesh extends SurfaceMesh {
  /** Per vertex: the nearest mapped muscle's index in {@link MUSCLES} plus one, 0 for none. */
  muscles: Uint8Array
  /** Per vertex: the next nearest mapped muscle, the same way. */
  seconds: Uint8Array
  /** Per vertex, 0–255: how far the colour leans to the second muscle (128 = half way). */
  leans: Uint8Array
  /** Per vertex, 0–255: how much mapped-muscle colour the skin takes. */
  covers: Uint8Array
  /** Per vertex, 0–255: how much of it is tendon. */
  tendons: Uint8Array
  /** Per vertex, 0–255: how near it is to a seam between muscles. */
  seams: Uint8Array
  /** Per vertex, four numbers: the point the fibres run through and its reference distance. */
  fibres: Float32Array
}

/** The figure as a mesh; `step` is the grid size in metres (smaller is finer and slower). */
export function buildBodyMesh(step = 0.01): BodyMesh {
  const mesh = surfaceNets(bodyDistance, [-0.42, -0.02, -0.18], [0.42, 1.8, 0.2], step)
  const count = mesh.positions.length / 3
  const muscles = new Uint8Array(count)
  const seconds = new Uint8Array(count)
  const leans = new Uint8Array(count)
  const covers = new Uint8Array(count)
  const tendons = new Uint8Array(count)
  const seams = new Uint8Array(count)
  const fibres = new Float32Array(count * 4)
  for (let v = 0; v < count; v++) {
    const skin = skinAt(mesh.positions[v * 3], mesh.positions[v * 3 + 1], mesh.positions[v * 3 + 2])
    muscles[v] = skin.first
    seconds[v] = skin.second
    leans[v] = Math.round(skin.lean * 255)
    covers[v] = Math.round(skin.cover * 255)
    tendons[v] = Math.round(skin.tendon * 255)
    seams[v] = Math.round(skin.seam * 255)
    fibres.set(skin.fibre, v * 4)
  }
  return { ...mesh, muscles, seconds, leans, covers, tendons, seams, fibres }
}

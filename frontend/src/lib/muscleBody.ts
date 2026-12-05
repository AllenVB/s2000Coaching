import type { Muscle as BodyMuscle } from '@/lib/muscleMap'
import type { Muscle } from '@/types/training'

/**
 * The server names 17 muscles; the 3D figure draws 19 regions. A server muscle colours every region it covers (the
 * lats and the middle back are both "Kanat", the hip's side and back are both "Kalça"), and a tap on a region picks
 * the server muscle it belongs to.
 */
const REGIONS: Record<Muscle, BodyMuscle[]> = {
  GOGUS: ['chest'],
  TRAPEZ: ['trapezius'],
  KANAT: ['lats', 'upperBack'],
  BEL: ['lowerBack'],
  ON_OMUZ: ['frontDelts'],
  YAN_OMUZ: ['sideDelts'],
  ARKA_OMUZ: ['rearDelts'],
  BICEPS: ['biceps'],
  TRICEPS: ['triceps'],
  ON_KOL: ['forearm'],
  KARIN: ['abs'],
  YAN_KARIN: ['obliques'],
  KALCA: ['glutes', 'abductors'],
  ON_BACAK: ['quadriceps'],
  ARKA_BACAK: ['hamstrings'],
  IC_BACAK: ['adductors'],
  BALDIR: ['calves'],
}

export function bodyRegions(muscle: Muscle): BodyMuscle[] {
  return REGIONS[muscle]
}

/** The server muscle a region of the figure belongs to. */
export function muscleOfRegion(region: BodyMuscle): Muscle | null {
  for (const [muscle, regions] of Object.entries(REGIONS) as [Muscle, BodyMuscle[]][]) {
    if (regions.includes(region)) return muscle
  }
  return null
}

/** Colours per server muscle as the figure wants them: one per region. */
export function regionColors(byMuscle: ReadonlyMap<Muscle, string>): Partial<Record<BodyMuscle, string>> {
  const colors: Partial<Record<BodyMuscle, string>> = {}
  for (const [muscle, color] of byMuscle) {
    for (const region of REGIONS[muscle]) colors[region] = color
  }
  return colors
}

import { MUSCLES, muscleLabel, type Muscle, type MuscleShare, type MuscleSource } from '@/types/training'

/** An exercise's shares add up to this, in steps of {@link SHARE_STEP} (the server's `MuscleShares`). */
export const SHARE_TOTAL = 100
export const SHARE_STEP = 5

export function sharesTotal(shares: MuscleShare[]): number {
  return shares.reduce((sum, entry) => sum + entry.share, 0)
}

export function shareOf(shares: MuscleShare[], muscle: Muscle): number {
  return shares.find((entry) => entry.muscle === muscle)?.share ?? 0
}

/**
 * Moves one muscle's share by a step (up or down), between 0 and 100; at 0 the muscle drops out. The list stays in
 * the muscles' own order, so the editor's rows do not jump.
 */
export function stepShare(shares: MuscleShare[], muscle: Muscle, by: number): MuscleShare[] {
  const next = Math.min(SHARE_TOTAL, Math.max(0, shareOf(shares, muscle) + by))
  const others = shares.filter((entry) => entry.muscle !== muscle)
  const updated = next > 0 ? [...others, { muscle, share: next }] : others
  const order = (entry: MuscleShare) => MUSCLES.findIndex((item) => item.value === entry.muscle)
  return updated.sort((a, b) => order(a) - order(b))
}

/** What the coach may save: nothing (back to the name), or shares that add up to exactly 100. */
export function canSaveShares(shares: MuscleShare[]): boolean {
  return shares.length === 0 || sharesTotal(shares) === SHARE_TOTAL
}

/** "Göğüs %60 · Ön omuz %20 · Triceps %20", largest share first. */
export function sharesText(shares: MuscleShare[]): string {
  return [...shares]
    .sort((a, b) => b.share - a.share)
    .map((entry) => `${muscleLabel(entry.muscle)} %${entry.share}`)
    .join(' · ')
}

/** Where the split comes from, for the line under the exercise; empty when the coach set it. */
export function sourceNote(source: MuscleSource | undefined): string {
  switch (source) {
    case 'NAME':
      return 'addan'
    case 'GROUP':
      return 'gruptan'
    case 'NONE':
      return 'kas yok'
    default:
      return ''
  }
}

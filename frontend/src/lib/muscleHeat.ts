import { MUSCLE_TONE } from '@/lib/muscleVolume'
import type { MuscleLoad } from '@/types/muscleLoad'
import { MUSCLES, muscleLabel, type Muscle } from '@/types/training'

/** Least worked → most worked, for the "Isı" view. */
export const LOAD_STOPS = [
  { at: 0, color: '#3fb96b' },
  { at: 1 / 3, color: '#f2c94c' },
  { at: 2 / 3, color: '#f08a3c' },
  { at: 1, color: '#e0433f' },
] as const

function channels(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function hexOf([red, green, blue]: [number, number, number]): string {
  return `#${[red, green, blue].map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`
}

/** The colour for a share of the most worked muscle (0…1), blended between the stops; null → not worked. */
export function loadColor(ratio: number | null): string {
  if (ratio === null || Number.isNaN(ratio)) return MUSCLE_TONE
  const value = Math.min(1, Math.max(0, ratio))
  const upper = LOAD_STOPS.findIndex((stop) => stop.at >= value)
  if (upper <= 0) return LOAD_STOPS[0].color
  const low = LOAD_STOPS[upper - 1]
  const high = LOAD_STOPS[upper]
  const mix = (value - low.at) / (high.at - low.at)
  const [a, b] = [channels(low.color), channels(high.color)]
  return hexOf([0, 1, 2].map((index) => a[index] + (b[index] - a[index]) * mix) as [number, number, number])
}

/** Each muscle's share of the most worked one; null for a muscle with no sets (or when nothing was logged). */
export function loadRatios(load: MuscleLoad | null | undefined): Map<Muscle, number | null> {
  const sets = new Map<Muscle, number>((load?.muscles ?? []).map((entry) => [entry.muscle, entry.sets]))
  const most = Math.max(0, ...sets.values())
  return new Map(
    MUSCLES.map(({ value }) => {
      const count = sets.get(value) ?? 0
      return [value, most > 0 && count > 0 ? count / most : null] as const
    }),
  )
}

/** "12", "7,5": effective sets as the member reads them. */
export function setsText(sets: number): string {
  return Number.isInteger(sets) ? String(sets) : sets.toFixed(1).replace('.', ',')
}

/** "Göğüs %60 · Ön omuz %20 · Triceps %20": how an exercise's work splits between muscles, largest share first. */
export function sharesText(shares: readonly { muscle: Muscle; share: number }[] | undefined): string {
  return [...(shares ?? [])]
    .sort((a, b) => b.share - a.share)
    .map((entry) => `${muscleLabel(entry.muscle)} %${entry.share}`)
    .join(' · ')
}

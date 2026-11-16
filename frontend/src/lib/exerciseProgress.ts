import type { WeightEntry } from '@/types/training'

/**
 * How the top weight of one exercise moved over the member's last sessions: the points for a small line, and the
 * first and last weight to say it in words. Sessions logged without a weight are skipped; with fewer than two
 * weighted sessions there is nothing to show yet.
 */
export interface ExerciseProgress {
  points: { session: number; weight: number }[]
  first: number
  last: number
  change: number
  best: number
}

export function exerciseProgress(history: WeightEntry[] | undefined): ExerciseProgress | null {
  const points = (history ?? [])
    .filter((entry): entry is WeightEntry & { topWeightKg: number } => entry.topWeightKg != null)
    .map((entry) => ({ session: entry.sessionNumber, weight: entry.topWeightKg }))
  if (points.length < 2) {
    return null
  }
  const first = points[0].weight
  const last = points[points.length - 1].weight
  return {
    points,
    first,
    last,
    change: Math.round((last - first) * 10) / 10,
    best: Math.max(...points.map((point) => point.weight)),
  }
}

/** The points as an SVG polyline inside a width × height box, lowest weight at the bottom. */
export function sparklinePath(points: { weight: number }[], width: number, height: number, pad = 3): string {
  const weights = points.map((point) => point.weight)
  const low = Math.min(...weights)
  const high = Math.max(...weights)
  const span = high - low || 1
  const step = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0
  return points
    .map((point, index) => {
      const x = pad + index * step
      const y = high === low ? height / 2 : pad + (1 - (point.weight - low) / span) * (height - pad * 2)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}

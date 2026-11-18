/** One day's "bugün nasılsın": each score 1 (bad) to 5 (good). */
export interface DailyMood {
  day: string
  energy: number
  sleep: number
  motivation: number
}

export type MoodScore = 'energy' | 'sleep' | 'motivation'

export const MOOD_SCORES: { key: MoodScore; label: string }[] = [
  { key: 'energy', label: 'Enerji' },
  { key: 'sleep', label: 'Uyku' },
  { key: 'motivation', label: 'Motivasyon' },
]

/** The same five faces for every question, worst first, so the scale reads the same each time. */
export const MOOD_FACES = [
  { value: 1, face: '😫', label: 'Çok kötü' },
  { value: 2, face: '😕', label: 'Kötü' },
  { value: 3, face: '😐', label: 'İdare eder' },
  { value: 4, face: '🙂', label: 'İyi' },
  { value: 5, face: '😄', label: 'Çok iyi' },
] as const

export function faceOf(value: number): string {
  return MOOD_FACES.find((face) => face.value === value)?.face ?? '·'
}

/** Average of one score over the entries, or null with none. */
export function averageOf(entries: DailyMood[], key: MoodScore): number | null {
  if (entries.length === 0) return null
  return entries.reduce((total, entry) => total + entry[key], 0) / entries.length
}

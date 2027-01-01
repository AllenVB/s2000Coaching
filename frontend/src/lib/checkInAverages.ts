import { addDays } from '@/lib/weeklyNutrition'
import { CHECK_IN_SCALES, type CheckIn } from '@/types/checkIn'

export interface CheckInAverages {
  /** How many weeks the averages are made of. */
  weeks: number
  scales: { key: string; label: string; low: string; high: string; average: number }[]
}

/** The average of each 1–5 score over the weeks that started in the last 30 days; null when there is none. */
export function monthAverages(checkIns: readonly CheckIn[], today: string): CheckInAverages | null {
  const from = addDays(today, -30)
  const recent = checkIns.filter((checkIn) => checkIn.weekStart >= from && checkIn.weekStart <= today)
  if (recent.length === 0) {
    return null
  }
  return {
    weeks: recent.length,
    scales: CHECK_IN_SCALES.map((scale) => ({
      ...scale,
      average: Math.round((recent.reduce((sum, checkIn) => sum + checkIn[scale.key], 0) / recent.length) * 10) / 10,
    })),
  }
}

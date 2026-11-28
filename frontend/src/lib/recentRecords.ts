import type { Intake } from '@/types/intake'
import type { DailyMood, MoodScore } from '@/types/mood'
import type { WorkoutLog } from '@/types/training'
import { addDays } from '@/lib/weeklyNutrition'
import { exerciseCount } from '@/lib/workoutStats'

/**
 * What "Son Kayıtlarım" on Planlarım shows: the member's own entries of the last days, worked out from what they already
 * entered. Pure, so it is easy to check.
 */

/** The last `count` days ending today, newest first. */
export function lastDays(today: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addDays(today, -index))
}

/** "28 Kas Cum" — short enough for a row on a phone. */
export function shortDay(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`)
  return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', weekday: 'short', timeZone: 'UTC' })
}

export interface WorkoutRow {
  id: string
  date: string
  dayName: string
  exercises: number
  sets: number
  reaction: string | null
}

/** The newest sessions first, at most `limit`. */
export function recentWorkouts(logs: readonly WorkoutLog[], limit = 5): WorkoutRow[] {
  return [...logs]
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn))
    .slice(0, limit)
    .map((log) => ({
      id: log.id,
      date: log.performedOn,
      dayName: log.dayName,
      exercises: exerciseCount(log),
      sets: log.sets.length,
      reaction: log.coachReaction ?? null,
    }))
}

/** Calories from the macros when they are written, else the calorie figure: the same rule as the daily form. */
export function caloriesOf(row: Pick<Intake, 'calories' | 'proteinG' | 'carbsG' | 'fatG'>): number {
  const macros = (row.proteinG ?? 0) * 4 + (row.carbsG ?? 0) * 4 + (row.fatG ?? 0) * 9
  return macros > 0 ? Math.round(macros) : row.calories
}

export interface NutritionRow {
  date: string
  calories: number | null
  waterLiters: number | null
  meals: number
}

/** One row per day of the last `days` days that has an intake entry or a meal photo, newest first. */
export function recentNutrition(
  today: string,
  intakes: readonly Intake[],
  mealDays: readonly string[],
  days = 7,
): NutritionRow[] {
  const byDay = new Map(intakes.map((row) => [row.consumedOn, row]))
  const meals = new Map<string, number>()
  for (const day of mealDays) meals.set(day, (meals.get(day) ?? 0) + 1)
  return lastDays(today, days).flatMap((date) => {
    const intake = byDay.get(date)
    const count = meals.get(date) ?? 0
    if (!intake && count === 0) return []
    return [{ date, calories: intake ? caloriesOf(intake) : null, waterLiters: intake?.waterLiters ?? null, meals: count }]
  })
}

/** Average of one score over the days that have an answer; null with none. */
export function moodAverage(moods: readonly DailyMood[], days: readonly string[], key: MoodScore): number | null {
  const wanted = new Set(days)
  const values = moods.filter((mood) => wanted.has(mood.day)).map((mood) => mood[key])
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length
}

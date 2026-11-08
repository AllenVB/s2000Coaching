/**
 * The member's own last thirty days, from what they already logged: how many days they trained (against the thirty
 * before), in how many of the last four weeks they trained at all, and how their weight moved. Pure, so the rules
 * are testable without a clock.
 */
export interface MonthSummary {
  workoutDays: number
  previousWorkoutDays: number
  /** Of the last four seven-day blocks, how many had at least one workout. */
  activeWeeks: number
  /** Last minus first weigh-in inside the thirty days, or null when there are fewer than two. */
  weightChangeKg: number | null
}

const DAY_MS = 86_400_000

/** Whole days from {@code from} to {@code to}, both ISO dates (yyyy-mm-dd); positive when {@code to} is later. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)
}

export function summariseMonth(
  workoutDates: string[],
  weighIns: { measuredOn: string; weightKg: number }[],
  today: string,
): MonthSummary {
  const trained = new Set(workoutDates)
  let workoutDays = 0
  let previousWorkoutDays = 0
  const activeBlocks = new Set<number>()
  for (const day of trained) {
    const age = daysBetween(day, today)
    if (age < 0) {
      continue
    }
    if (age <= 29) {
      workoutDays++
      if (age <= 27) {
        activeBlocks.add(Math.floor(age / 7))
      }
    } else if (age <= 59) {
      previousWorkoutDays++
    }
  }
  const inWindow = weighIns
    .filter((entry) => {
      const age = daysBetween(entry.measuredOn, today)
      return age >= 0 && age <= 29
    })
    .sort((a, b) => a.measuredOn.localeCompare(b.measuredOn))
  const weightChangeKg =
    inWindow.length >= 2 ? Math.round((inWindow[inWindow.length - 1].weightKg - inWindow[0].weightKg) * 10) / 10 : null
  return { workoutDays, previousWorkoutDays, activeWeeks: activeBlocks.size, weightChangeKg }
}

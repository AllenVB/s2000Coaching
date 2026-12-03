import type { WorkoutLog } from '@/types/training'

/** How many different exercises a session had a set for (4–12 is typical, so this reads better than a kg total). */
export function exerciseCount(log: WorkoutLog): number {
  return new Set(log.sets.map((set) => set.planExerciseId)).size
}

export function totalReps(log: WorkoutLog): number {
  return log.sets.reduce((sum, set) => sum + set.reps, 0)
}

/** Sessions per calendar month, newest month first — the shape the history page groups by. */
export function groupByMonth(logs: WorkoutLog[]): { month: string; logs: WorkoutLog[] }[] {
  const byMonth = new Map<string, WorkoutLog[]>()

  for (const log of [...logs].sort((a, b) => b.performedOn.localeCompare(a.performedOn))) {
    // `performedOn` is an ISO date, so slicing is safe and avoids a timezone shift that
    // `new Date()` would introduce for sessions near midnight.
    const key = log.performedOn.slice(0, 7)
    const bucket = byMonth.get(key)
    if (bucket) {
      bucket.push(log)
    } else {
      byMonth.set(key, [log])
    }
  }

  return [...byMonth.entries()].map(([month, monthLogs]) => ({ month, logs: monthLogs }))
}

export function formatMonth(month: string): string {
  const [year, monthNumber] = month.split('-')
  return new Date(Number(year), Number(monthNumber) - 1, 1).toLocaleDateString('tr-TR', {
    month: 'long',
    year: 'numeric',
  })
}

/** The ISO date `months` calendar months before `today` (the 31st falls back to the month's last day). */
export function monthsBefore(today: string, months: number): string {
  const [year, month, day] = today.split('-').map(Number)
  const target = new Date(Date.UTC(year, month - 1 - months, 1))
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(day, lastDay))
  return target.toISOString().slice(0, 10)
}

/** Sessions from the last `months` months up to and including today, newest first. */
export function recentLogs(logs: WorkoutLog[], today: string, months = 3): WorkoutLog[] {
  const from = monthsBefore(today, months)
  return logs
    .filter((log) => log.performedOn > from && log.performedOn <= today)
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn))
}

/** A session as read back: each exercise in the order it was done, with its sets' reps and weight in set order. */
export function exercisesOf(log: WorkoutLog): { name: string; sets: { reps: number; weightKg: number | null }[] }[] {
  const byExercise = new Map<string, { name: string; sets: { setNumber: number; reps: number; weightKg: number | null }[] }>()
  for (const set of log.sets) {
    const entry = byExercise.get(set.planExerciseId) ?? { name: set.exerciseName, sets: [] }
    entry.sets.push({ setNumber: set.setNumber, reps: set.reps, weightKg: set.weightKg })
    byExercise.set(set.planExerciseId, entry)
  }
  return [...byExercise.values()].map(({ name, sets }) => ({
    name,
    sets: sets.sort((a, b) => a.setNumber - b.setNumber).map(({ reps, weightKg }) => ({ reps, weightKg })),
  }))
}

/** "12 × 60 kg", or "12 tekrar" for a set without a weight. */
export function setText(set: { reps: number; weightKg: number | null }): string {
  return set.weightKg != null ? `${set.reps} × ${set.weightKg.toLocaleString('tr-TR')} kg` : `${set.reps} tekrar`
}

/**
 * What the member did last time on an exercise, before `date`: the newest earlier session with sets for it, found by
 * the plan line first and, failing that (a new programme gives the same exercise a new line), by the exercise's name.
 */
export function previousSets(
  logs: WorkoutLog[],
  exercise: { planExerciseId: string; name: string },
  date: string,
): { performedOn: string; sets: { setNumber: number; reps: number; weightKg: number | null }[] } | null {
  const name = exercise.name.trim().toLocaleLowerCase('tr-TR')
  const earlier = logs.filter((log) => log.performedOn < date).sort((a, b) => b.performedOn.localeCompare(a.performedOn))
  for (const match of [
    (set: WorkoutLog['sets'][number]) => set.planExerciseId === exercise.planExerciseId,
    (set: WorkoutLog['sets'][number]) => set.exerciseName.trim().toLocaleLowerCase('tr-TR') === name,
  ]) {
    for (const log of earlier) {
      const sets = log.sets.filter(match)
      if (sets.length > 0) {
        return {
          performedOn: log.performedOn,
          sets: sets
            .map(({ setNumber, reps, weightKg }) => ({ setNumber, reps, weightKg }))
            .sort((a, b) => a.setNumber - b.setNumber),
        }
      }
    }
  }
  return null
}

/**
 * The plan day "+" opens on: the one already logged on `date` if there is one, otherwise the day after the most
 * recently logged one (wrapping round to the first), otherwise the first day. Only days of the plan count.
 */
export function suggestedDayId(dayIds: string[], logs: WorkoutLog[], date: string): string | null {
  if (dayIds.length === 0) return null
  const own = logs.filter((log) => dayIds.includes(log.dayId) && log.performedOn <= date)
  const sameDay = own.find((log) => log.performedOn === date)
  if (sameDay) return sameDay.dayId
  const last = own.reduce<WorkoutLog | null>((latest, log) => (!latest || log.performedOn > latest.performedOn ? log : latest), null)
  if (!last) return dayIds[0]
  return dayIds[(dayIds.indexOf(last.dayId) + 1) % dayIds.length]
}

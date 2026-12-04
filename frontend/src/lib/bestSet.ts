import type { WorkoutLog } from '@/types/training'

/** Past this many reps a set says more about endurance than strength, and the estimate stops being reliable (as on the server). */
const MAX_REPS_FOR_1RM = 12

export interface SetLike {
  reps: number
  weightKg: number | null
}

/** Epley: weight × (1 + reps / 30), and just the weight for a single. Null for a set that cannot be rated. */
export function oneRepMax(set: SetLike): number | null {
  if (set.weightKg == null || set.weightKg <= 0 || set.reps < 1 || set.reps > MAX_REPS_FOR_1RM) return null
  const estimate = set.reps === 1 ? set.weightKg : set.weightKg * (1 + set.reps / 30)
  return Math.round(estimate * 10) / 10
}

/**
 * The set that counts for progress: the one with the highest estimated one-rep max, so 20 kg × 6 (24,0) beats
 * 10 kg × 10 (13,3). The earlier of two equal sets wins. Null when no set can be rated.
 */
export function bestSetIndex(sets: SetLike[]): number | null {
  let best: number | null = null
  let bestValue = -1
  sets.forEach((set, index) => {
    const value = oneRepMax(set)
    if (value !== null && value > bestValue) {
      best = index
      bestValue = value
    }
  })
  return best
}

export interface SessionBest {
  /** ISO date of the workout. */
  on: string
  reps: number
  weightKg: number
  oneRepMaxKg: number
  /** Better than every earlier session of this exercise (never the first one: that is a baseline). */
  record: boolean
  /** Change in the estimate since the session before, null for the first. */
  change: number | null
}

export interface ExerciseProgress {
  name: string
  /** Oldest first. */
  sessions: SessionBest[]
}

const keyOf = (name: string) => name.trim().toLocaleLowerCase('tr-TR')

/**
 * Every exercise with only its best set of each workout kept: the progress record. Exercises are matched by name, since
 * a new programme gives the same movement a new plan line. Exercises never done with a rateable set are left out.
 */
export function progressRecords(logs: WorkoutLog[]): ExerciseProgress[] {
  const byExercise = new Map<string, { name: string; days: Map<string, SetLike[]> }>()
  for (const log of logs) {
    for (const set of log.sets) {
      const key = keyOf(set.exerciseName)
      const entry = byExercise.get(key) ?? { name: set.exerciseName, days: new Map() }
      const day = entry.days.get(log.performedOn) ?? []
      day.push({ reps: set.reps, weightKg: set.weightKg })
      entry.days.set(log.performedOn, day)
      byExercise.set(key, entry)
    }
  }
  const result: ExerciseProgress[] = []
  for (const { name, days } of byExercise.values()) {
    const sessions: SessionBest[] = []
    let highest = -1
    for (const on of [...days.keys()].sort()) {
      const sets = days.get(on)!
      const index = bestSetIndex(sets)
      if (index === null) continue
      const set = sets[index]
      const value = oneRepMax(set)!
      const before = sessions[sessions.length - 1]
      sessions.push({
        on,
        reps: set.reps,
        weightKg: set.weightKg!,
        oneRepMaxKg: value,
        record: before !== undefined && value > highest,
        change: before ? Math.round((value - before.oneRepMaxKg) * 10) / 10 : null,
      })
      highest = Math.max(highest, value)
    }
    if (sessions.length > 0) result.push({ name, sessions })
  }
  // The exercises trained most recently first.
  return result.sort((a, b) => b.sessions[b.sessions.length - 1].on.localeCompare(a.sessions[a.sessions.length - 1].on) || a.name.localeCompare(b.name, 'tr'))
}

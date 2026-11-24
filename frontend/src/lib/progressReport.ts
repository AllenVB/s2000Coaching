import { daysBetween } from '@/lib/memberMonth'
import type { CheckIn } from '@/types/checkIn'
import type { Measurement } from '@/types/measurement'
import type { DailyMood } from '@/types/mood'
import type { WorkoutLog } from '@/types/training'

/**
 * "Aylık ilerleme raporu": the last thirty days of a member, from what they already logged. Pure, so every figure is
 * tested without a clock; the PDF only lays it out.
 */
export interface ProgressReport {
  memberName: string
  from: string
  to: string
  measurements: MeasureChange[]
  workouts: { days: number; previousDays: number; activeWeeks: number; sets: number; volumeKg: number }
  lifts: LiftProgress[]
  checkIns: { count: number; sleep: number | null; stress: number | null; energy: number | null; hunger: number | null; adherence: number | null }
  mood: { answers: number; energy: number | null; sleep: number | null; motivation: number | null }
}

/** One body measure: the first and the last value inside the period (or the last one before it as the start). */
export interface MeasureChange {
  label: string
  unit: string
  start: number
  end: number
  change: number
}

/** An exercise's heaviest set on its first day in the period, and its heaviest set in the whole period. */
export interface LiftProgress {
  exercise: string
  firstKg: number
  bestKg: number
  sessions: number
}

const MEASURES: { key: keyof Measurement; label: string; unit: string }[] = [
  { key: 'weightKg', label: 'Kilo', unit: 'kg' },
  { key: 'waistCm', label: 'Bel', unit: 'cm' },
  { key: 'chestCm', label: 'Göğüs', unit: 'cm' },
  { key: 'hipCm', label: 'Kalça', unit: 'cm' },
  { key: 'armCm', label: 'Kol', unit: 'cm' },
  { key: 'thighCm', label: 'Bacak', unit: 'cm' },
]

const round1 = (value: number) => Math.round(value * 10) / 10
const average = (values: number[]) => (values.length === 0 ? null : round1(values.reduce((a, b) => a + b, 0) / values.length))

function shiftDays(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function buildProgressReport(input: {
  memberName: string
  today: string
  measurements: Measurement[]
  workouts: WorkoutLog[]
  checkIns: CheckIn[]
  moods: DailyMood[]
}): ProgressReport {
  const { today } = input
  const from = shiftDays(today, -29)
  const inPeriod = (day: string) => {
    const age = daysBetween(day, today)
    return age >= 0 && age <= 29
  }

  // Measurements: the first inside the period (or, when there is one, the last before it) against the last inside.
  const sorted = [...input.measurements].sort((a, b) => a.measuredOn.localeCompare(b.measuredOn))
  const measurements: MeasureChange[] = []
  for (const { key, label, unit } of MEASURES) {
    const withValue = sorted.filter((entry) => typeof entry[key] === 'number')
    const inside = withValue.filter((entry) => inPeriod(entry.measuredOn))
    if (inside.length === 0) continue
    const before = withValue.filter((entry) => entry.measuredOn < from).at(-1)
    const startEntry = before ?? inside[0]
    const endEntry = inside[inside.length - 1]
    if (startEntry === endEntry) continue
    const start = startEntry[key] as number
    const end = endEntry[key] as number
    measurements.push({ label, unit, start, end, change: round1(end - start) })
  }

  // Training: days, the thirty before, active weeks, sets and volume (weight × reps where a weight was given).
  const logs = input.workouts.filter((log) => inPeriod(log.performedOn))
  const days = new Set(logs.map((log) => log.performedOn))
  const previousDays = new Set(
    input.workouts.map((log) => log.performedOn).filter((day) => {
      const age = daysBetween(day, today)
      return age >= 30 && age <= 59
    }),
  )
  const activeWeeks = new Set([...days].map((day) => daysBetween(day, today)).filter((age) => age <= 27).map((age) => Math.floor(age / 7)))
  let sets = 0
  let volume = 0
  const perExercise = new Map<string, { firstDay: string; firstKg: number; bestKg: number; days: Set<string> }>()
  for (const log of [...logs].sort((a, b) => a.performedOn.localeCompare(b.performedOn))) {
    for (const set of log.sets) {
      sets += 1
      if (set.weightKg == null || set.weightKg <= 0) continue
      volume += set.weightKg * set.reps
      const name = set.exerciseName.trim()
      const entry = perExercise.get(name)
      if (!entry) {
        perExercise.set(name, { firstDay: log.performedOn, firstKg: set.weightKg, bestKg: set.weightKg, days: new Set([log.performedOn]) })
      } else {
        if (log.performedOn === entry.firstDay) entry.firstKg = Math.max(entry.firstKg, set.weightKg)
        entry.bestKg = Math.max(entry.bestKg, set.weightKg)
        entry.days.add(log.performedOn)
      }
    }
  }
  // The lifts done on at least two days, most improved first; at most eight.
  const lifts: LiftProgress[] = [...perExercise.entries()]
    .filter(([, entry]) => entry.days.size >= 2)
    .map(([exercise, entry]) => ({ exercise, firstKg: entry.firstKg, bestKg: entry.bestKg, sessions: entry.days.size }))
    .sort((a, b) => b.bestKg - b.firstKg - (a.bestKg - a.firstKg) || a.exercise.localeCompare(b.exercise, 'tr'))
    .slice(0, 8)

  // Weekly check-ins whose week started inside the period (a week starting a few days before still mostly belongs).
  const checkIns = input.checkIns.filter((checkIn) => {
    const age = daysBetween(checkIn.weekStart, today)
    return age >= 0 && age <= 33
  })
  const moods = input.moods.filter((mood) => inPeriod(mood.day))

  return {
    memberName: input.memberName,
    from,
    to: today,
    measurements,
    workouts: { days: days.size, previousDays: previousDays.size, activeWeeks: activeWeeks.size, sets, volumeKg: Math.round(volume) },
    lifts,
    checkIns: {
      count: checkIns.length,
      sleep: average(checkIns.map((c) => c.sleep)),
      stress: average(checkIns.map((c) => c.stress)),
      energy: average(checkIns.map((c) => c.energy)),
      hunger: average(checkIns.map((c) => c.hunger)),
      adherence: average(checkIns.flatMap((c) => (c.dietAdherencePercent == null ? [] : [c.dietAdherencePercent]))),
    },
    mood: {
      answers: moods.length,
      energy: average(moods.map((m) => m.energy)),
      sleep: average(moods.map((m) => m.sleep)),
      motivation: average(moods.map((m) => m.motivation)),
    },
  }
}

/**
 * What the member writes down each day, checked before it is sent: a workout set by set, the day's food and water,
 * the day's steps and cardio. The rules are the website's (frontend/src/components/history/*), so a day entered on
 * the phone and one entered on the site are held to the same limits as the server.
 */
import type { UpsertActivityInput } from '@/types/activity'
import type { IntakeDayType, UpsertIntakeInput } from '@/types/intake'
import { parseFigure } from '@/types/monthlyRecord'
import type { PlanDay, SaveWorkoutLogInput, WorkoutLog } from '@/types/training'

/* ---------- workout ---------- */

export interface SetCell {
  reps: string
  weightKg: string
}

export type WorkoutCells = Record<string, SetCell[]>

/** A box per set of every exercise, filled from the session already saved for that day and date when there is one. */
export function seedCells(day: PlanDay, existing: WorkoutLog | undefined): WorkoutCells {
  const cells: WorkoutCells = {}
  for (const planExercise of day.exercises) {
    cells[planExercise.id] = Array.from({ length: planExercise.setCount }, (_unused, index) => {
      const recorded = existing?.sets.find((set) => set.planExerciseId === planExercise.id && set.setNumber === index + 1)
      return {
        reps: recorded ? String(recorded.reps) : '',
        weightKg: recorded?.weightKg != null ? String(recorded.weightKg).replace('.', ',') : '',
      }
    })
  }
  return cells
}

/** Last time's weights written into the empty kg boxes ("Kiloları aktar"); boxes the member already filled stay. */
export function copyWeights(cells: SetCell[], weights: (number | null | undefined)[]): SetCell[] {
  return cells.map((cell, index) => {
    const weight = weights[index]
    return cell.weightKg.trim() === '' && weight != null ? { ...cell, weightKg: String(weight).replace('.', ',') } : cell
  })
}

/**
 * The session to send, or what is wrong with it. A set with no repetitions was not done and is left out rather than
 * stored as zero; at least one set must be there.
 */
export function workoutInput(
  day: PlanDay,
  cells: WorkoutCells,
  date: string,
  note: string | null,
): { input: SaveWorkoutLogInput } | { error: string } {
  const sets: SaveWorkoutLogInput['sets'] = []
  for (const planExercise of day.exercises) {
    for (const [index, cell] of (cells[planExercise.id] ?? []).entries()) {
      if (cell.reps.trim() === '') continue
      const reps = Number(cell.reps.trim())
      const weight = cell.weightKg.trim() === '' ? null : Number(cell.weightKg.trim().replace(',', '.'))
      if (!Number.isInteger(reps) || reps < 0 || reps > 1000 || (weight !== null && !(weight >= 0 && weight <= 999))) {
        return { error: `${planExercise.exercise.name} ${index + 1}. set için geçerli bir tekrar sayısı (ve kilo) yaz.` }
      }
      sets.push({ planExerciseId: planExercise.id, setNumber: index + 1, reps, weightKg: weight })
    }
  }
  if (sets.length === 0) return { error: 'En az bir setin tekrar sayısını yaz.' }
  return { input: { dayId: day.id, performedOn: date, note, sets } }
}

/* ---------- food and water ---------- */

export interface IntakeForm {
  dayType: IntakeDayType | ''
  calories: string
  carbs: string
  fat: string
  protein: string
  water: string
}

/** Calories implied by the typed macros (4 kcal per gram of carbohydrate and protein, 9 of fat); null when none is typed. */
export function macroCalories(carbs: string, fat: string, protein: string): number | null {
  const grams = [carbs, fat, protein].map((text) => {
    const value = parseFigure(text)
    return typeof value === 'number' ? value : 0
  })
  return grams.some((value) => value > 0) ? Math.round(grams[0] * 4 + grams[1] * 9 + grams[2] * 4) : null
}

export function intakeInput(form: IntakeForm, date: string): { input: UpsertIntakeInput } | { error: string } {
  if (form.dayType === '') return { error: 'Önce o günün antrenman mı dinlenme günü mü olduğunu seç.' }
  const kcal = parseFigure(form.calories)
  if (kcal === null || kcal === 'invalid' || kcal > 20000) return { error: 'O gün aldığın kaloriyi yaz (0 – 20.000).' }
  const [carbs, fat, protein, water] = [form.carbs, form.fat, form.protein, form.water].map(parseFigure)
  if ([carbs, fat, protein, water].includes('invalid') || (typeof water === 'number' && water > 20)) {
    return { error: 'Makrolar gram, su litre olarak geçerli bir sayı olmalı (su en fazla 20 L).' }
  }
  const whole = (value: number | null | 'invalid') => (typeof value === 'number' ? Math.round(value) : null)
  return {
    input: {
      consumedOn: date,
      calories: Math.round(kcal),
      carbsG: whole(carbs),
      fatG: whole(fat),
      proteinG: whole(protein),
      waterLiters: typeof water === 'number' ? water : null,
      dayType: form.dayType,
    },
  }
}

/* ---------- steps and cardio ---------- */

/** A whole number typed with or without thousands dots ("12.500"); empty is null. */
export function wholeOrNull(text: string, max: number): number | null | 'invalid' {
  if (text.trim() === '') return null
  const value = Number(text.trim().replace(/\./g, ''))
  return Number.isInteger(value) && value >= 0 && value <= max ? value : 'invalid'
}

export function activityInput(steps: string, cardio: string, date: string): { input: UpsertActivityInput } | { error: string } {
  const stepsValue = wholeOrNull(steps, 200_000)
  const cardioValue = wholeOrNull(cardio, 1440)
  if (stepsValue === 'invalid' || cardioValue === 'invalid') {
    return { error: 'Adım 0–200.000, kardiyo süresi 0–1440 dakika arasında bir tam sayı olmalı.' }
  }
  if (stepsValue === null && cardioValue === null) return { error: 'Adım sayısı ya da kardiyo süresinden en az birini yaz.' }
  return { input: { performedOn: date, steps: stepsValue, cardioMinutes: cardioValue } }
}

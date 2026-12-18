/**
 * The weekly nutrition album (website: lib/weeklyNutrition.ts and WeeklyNutritionAlbum): one Monday-to-Sunday week's
 * total calories, how they split into carbohydrate, fat and protein, and one photo. Checked the way the website checks
 * it, so the server's answer is never the first to say what is wrong.
 */
import { shiftDay, todayIso } from '@/lib/dates'
import type { Macros } from '@/types/weeklyNutrition'

/** The server takes a week up to three years back, and up to 100 000 kcal for it. */
export const MAX_WEEKS_BACK = 156
export const MAX_WEEK_CALORIES = 100_000

/** kcal in a gram: carbohydrate and protein 4, fat 9 (the server uses the same). */
const KCAL_PER_GRAM = { carbs: 4, protein: 4, fat: 9 }

/** The Monday of the week `iso` falls in. */
export function mondayOf(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  const sinceMonday = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7
  return shiftDay(iso, -sinceMonday)
}

/** This week's Monday and the ones before it, newest first. */
export function recentWeeks(count: number, today: string = todayIso()): string[] {
  const monday = mondayOf(today)
  return Array.from({ length: count }, (_unused, index) => shiftDay(monday, -7 * index))
}

const round1 = (value: number) => Math.round((value + Number.EPSILON) * 10) / 10

/** The week's calories split by percentage into grams, spread over `days` days (1: the whole week). */
export function macrosOf(calories: number, carbsPercent: number, fatPercent: number, proteinPercent: number, days = 1): Macros {
  return {
    calories: round1(calories / days),
    carbsG: round1((calories * carbsPercent) / 100 / KCAL_PER_GRAM.carbs / days),
    fatG: round1((calories * fatPercent) / 100 / KCAL_PER_GRAM.fat / days),
    proteinG: round1((calories * proteinPercent) / 100 / KCAL_PER_GRAM.protein / days),
  }
}

export interface WeekForm {
  calories: string
  carbs: string
  fat: string
  protein: string
}

export interface WeekValues {
  calories: number
  carbsPercent: number
  fatPercent: number
  proteinPercent: number
}

function whole(text: string): number | null {
  const trimmed = text.trim()
  if (trimmed === '') return null
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN
}

/** The three percentages' total so far, for the hint under the boxes. */
export function percentTotal(form: WeekForm): number {
  return [form.carbs, form.fat, form.protein].map(whole).reduce<number>((sum, value) => sum + (value !== null && !Number.isNaN(value) ? value : 0), 0)
}

/** The values to save, or what is wrong with them. */
export function weekValues(form: WeekForm): { values: WeekValues } | { error: string } {
  const calories = whole(form.calories)
  if (calories === null || Number.isNaN(calories) || calories < 1 || calories > MAX_WEEK_CALORIES) {
    return { error: 'Haftalık toplam kaloriyi 1 ile 100.000 arasında bir tam sayı olarak gir.' }
  }
  const percents = [whole(form.carbs), whole(form.fat), whole(form.protein)]
  if (!percents.every((value) => value !== null && !Number.isNaN(value) && value <= 100)) {
    return { error: 'Karbonhidrat, yağ ve protein yüzdelerini 0 ile 100 arasında tam sayı olarak gir.' }
  }
  const [carbsPercent, fatPercent, proteinPercent] = percents as number[]
  const total = carbsPercent + fatPercent + proteinPercent
  if (total !== 100) return { error: `Yüzdelerin toplamı 100 olmalı (şu an ${total}).` }
  return { values: { calories, carbsPercent, fatPercent, proteinPercent } }
}

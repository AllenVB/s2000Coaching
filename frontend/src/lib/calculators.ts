/**
 * The estimates behind the public calculators. Everything here is a textbook formula applied to
 * what the visitor typed; none of it is stored or sent anywhere, and every result is a starting
 * point, not a prescription.
 */

export type Sex = 'FEMALE' | 'MALE'

export interface Body {
  sex: Sex
  ageYears: number
  heightCm: number
  weightKg: number
}

/** Bounds the form accepts; the same ones the member sign-up uses for height and age. */
export const BODY_LIMITS = {
  age: { min: 14, max: 100 },
  height: { min: 100, max: 250 },
  weight: { min: 30, max: 300 },
} as const

/** Basal metabolic rate (kcal/day) by the Mifflin–St Jeor equation. */
export function basalMetabolicRate({ sex, ageYears, heightCm, weightKg }: Body): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears
  return sex === 'MALE' ? base + 5 : base - 161
}

export interface ActivityLevel {
  value: string
  label: string
  multiplier: number
}

export const ACTIVITY_LEVELS: ActivityLevel[] = [
  { value: 'sedentary', label: 'Hareketsiz — masa başı, antrenman yok', multiplier: 1.2 },
  { value: 'light', label: 'Hafif aktif — haftada 1–3 gün antrenman', multiplier: 1.375 },
  { value: 'moderate', label: 'Orta aktif — haftada 3–5 gün antrenman', multiplier: 1.55 },
  { value: 'high', label: 'Çok aktif — haftada 6–7 gün antrenman', multiplier: 1.725 },
  { value: 'extreme', label: 'Aşırı aktif — günde iki antrenman ya da ağır fiziksel iş', multiplier: 1.9 },
]

export interface Goal {
  value: string
  label: string
  /** Share of maintenance calories eaten: 0.85 is a 15% deficit. */
  factor: number
}

export const GOALS: Goal[] = [
  { value: 'lose', label: 'Yağ yakmak (yaklaşık %15 açık)', factor: 0.85 },
  { value: 'maintain', label: 'Kiloyu korumak', factor: 1 },
  { value: 'gain', label: 'Kas kazanmak (yaklaşık %10 fazla)', factor: 1.1 },
]

export interface CalorieEstimate {
  bmr: number
  maintenance: number
  target: number
  /** True when the goal would have put the target under the resting rate, so it was held at it. */
  heldAtBmr: boolean
}

/** Maintenance is BMR times the activity factor; the target moves it by the goal and never goes under BMR. */
export function estimateCalories(body: Body, activity: ActivityLevel, goal: Goal): CalorieEstimate {
  const bmr = basalMetabolicRate(body)
  const maintenance = bmr * activity.multiplier
  const wanted = maintenance * goal.factor
  const heldAtBmr = wanted < bmr
  return {
    bmr: Math.round(bmr),
    maintenance: Math.round(maintenance),
    target: Math.round(heldAtBmr ? bmr : wanted),
    heldAtBmr,
  }
}

export interface MacroSplit {
  value: string
  label: string
  carbsPercent: number
  fatPercent: number
  proteinPercent: number
}

export const MACRO_SPLITS: MacroSplit[] = [
  { value: 'balanced', label: 'Dengeli', carbsPercent: 45, fatPercent: 30, proteinPercent: 25 },
  { value: 'high-protein', label: 'Yüksek protein', carbsPercent: 40, fatPercent: 25, proteinPercent: 35 },
  { value: 'low-carb', label: 'Düşük karbonhidrat', carbsPercent: 25, fatPercent: 45, proteinPercent: 30 },
]

export interface BodyMassIndex {
  value: number
  category: string
  /** Weights that fall inside the "normal" band for this height. */
  healthyRangeKg: [number, number]
}

/** World Health Organization bands; they say nothing about muscle, which is why the page says so. */
export function bodyMassIndex(heightCm: number, weightKg: number): BodyMassIndex {
  const meters = heightCm / 100
  const value = weightKg / (meters * meters)
  const category =
    value < 18.5 ? 'Zayıf' : value < 25 ? 'Normal' : value < 30 ? 'Fazla kilolu' : 'Obez'
  return {
    value,
    category,
    healthyRangeKg: [18.5 * meters * meters, 24.9 * meters * meters],
  }
}

/** Rep counts the one-rep-max formulas hold up for; beyond it, endurance matters as much as strength. */
export const ONE_REP_MAX_LIMITS = { reps: { min: 1, max: 12 }, weight: { min: 1, max: 700 } } as const

export interface OneRepMax {
  epley: number
  brzycki: number
  lombardi: number
  /** The mean of the three: no single formula wins at every rep count, and the mean smooths their disagreement. */
  estimate: number
}

/**
 * The heaviest single the lifter could be expected to do, from a set of {@code reps} with {@code weightKg}.
 * Epley 1985: w(1 + r/30). Brzycki 1993: w·36/(37 − r). Lombardi 1989: w·r^0.10. They agree closely up to about ten
 * reps and drift apart after it, which is why the page caps the reps at twelve.
 */
export function oneRepMax(weightKg: number, reps: number): OneRepMax {
  const epley = reps === 1 ? weightKg : weightKg * (1 + reps / 30)
  const brzycki = reps === 1 ? weightKg : (weightKg * 36) / (37 - reps)
  const lombardi = reps === 1 ? weightKg : weightKg * Math.pow(reps, 0.1)
  return { epley, brzycki, lombardi, estimate: (epley + brzycki + lombardi) / 3 }
}

/** Percentages of the one-rep max people train at, with the weight each is and the reps it is usually good for. */
export const PERCENT_TABLE = [
  { percent: 95, reps: '1–2' },
  { percent: 90, reps: '3–4' },
  { percent: 85, reps: '5–6' },
  { percent: 80, reps: '7–8' },
  { percent: 75, reps: '9–10' },
  { percent: 70, reps: '11–12' },
  { percent: 65, reps: '13–15' },
  { percent: 60, reps: '15+' },
] as const

export interface ProteinGoal {
  value: string
  label: string
  /** grams per kilogram of body weight per day */
  low: number
  high: number
  note: string
}

/**
 * Daily protein by purpose. The anchors are the published ones: the recommended intake for a healthy adult is
 * 0.8 g/kg; for people who exercise, the International Society of Sports Nutrition gives 1.4–2.0 g/kg, strength and
 * power athletes at 1.6–2.0, endurance athletes at 1.0–1.6, and says more (2.3–3.1 g/kg) may be needed to keep lean
 * mass while eating in a calorie deficit. The deficit row therefore starts where the general range ends (2.0) and
 * stops at where the ISSN's deficit range begins (2.3), instead of inventing a number between sources.
 */
export const PROTEIN_GOALS: ProteinGoal[] = [
  { value: 'health', label: 'Genel sağlık (antrenman yok ya da az)', low: 0.8, high: 1.0, note: 'Sağlıklı yetişkin için önerilen alım 0,8 g/kg\'dır.' },
  { value: 'endurance', label: 'Dayanıklılık (koşu, bisiklet, yüzme)', low: 1.0, high: 1.6, note: 'Dayanıklılık sporcuları için yayımlanan aralık.' },
  { value: 'muscle', label: 'Kas kazanmak (ağırlık antrenmanı)', low: 1.6, high: 2.0, note: 'Kuvvet ve güç sporcuları için yayımlanan aralık.' },
  { value: 'cut', label: 'Yağ yakarken kasını korumak (kalori açığı)', low: 2.0, high: 2.3, note: 'Kalori açığında kası korumak için daha fazlası gerekebilir; çok zayıf ve ileri düzey biri için 3,1 g/kg\'a kadar çıkabilir.' },
]

export function proteinRange(weightKg: number, goal: ProteinGoal): { lowG: number; highG: number } {
  return { lowG: Math.round(weightKg * goal.low), highG: Math.round(weightKg * goal.high) }
}

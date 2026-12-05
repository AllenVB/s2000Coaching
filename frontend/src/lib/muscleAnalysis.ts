import { addDays } from '@/lib/weeklyNutrition'
import { loggedLoad, MUSCLES, muscleLabel, type Muscle, type MuscleLoad } from '@/lib/muscleMap'
import type { PlanExercise, WorkoutLog } from '@/types/training'

/**
 * Working sets a week that move a muscle, from the usual evidence on growth: about ten to twenty for the big muscles,
 * somewhat fewer for the small ones and for those the presses and rows already hit as helpers. Below the range the
 * muscle gets too little to grow; above it the extra mostly costs recovery. Counts are effective sets (a helper's
 * share counts for part of a set), so a range is a guide, not a rule.
 */
export const WEEKLY_TARGETS: Record<Muscle, { min: number; max: number }> = {
  chest: { min: 10, max: 20 },
  frontDelts: { min: 4, max: 12 },
  sideDelts: { min: 8, max: 18 },
  rearDelts: { min: 6, max: 16 },
  trapezius: { min: 4, max: 12 },
  lats: { min: 10, max: 20 },
  upperBack: { min: 8, max: 18 },
  lowerBack: { min: 3, max: 10 },
  biceps: { min: 8, max: 16 },
  triceps: { min: 8, max: 16 },
  forearm: { min: 3, max: 10 },
  abs: { min: 4, max: 14 },
  obliques: { min: 3, max: 10 },
  glutes: { min: 8, max: 18 },
  quadriceps: { min: 10, max: 20 },
  hamstrings: { min: 8, max: 16 },
  adductors: { min: 3, max: 10 },
  abductors: { min: 3, max: 10 },
  calves: { min: 8, max: 16 },
}

/** The muscles worth working on two days of the week rather than one. */
const TWICE_A_WEEK: Muscle[] = ['chest', 'lats', 'upperBack', 'quadriceps', 'hamstrings', 'glutes', 'sideDelts', 'biceps', 'triceps']

export type MuscleStatus = 'none' | 'low' | 'good' | 'high'

export interface MuscleRow {
  muscle: Muscle
  label: string
  /** Effective sets of the last 7 days, to the half. */
  sets: number
  /** The 7 days before those. */
  previous: number
  /** Days of the last 7 on which the muscle got at least a full effective set. */
  days: number
  /** Days since the muscle last got a full set (within the last 30 days); null when it did not. */
  lastDaysAgo: number | null
  status: MuscleStatus
  min: number
  max: number
}

export type BalanceVerdict = 'balanced' | 'a-low' | 'b-low' | 'none'

export interface Balance {
  key: string
  label: string
  aLabel: string
  bLabel: string
  a: number
  b: number
  verdict: BalanceVerdict
  /** What the verdict means, in a sentence. */
  note: string
}

export interface Finding {
  tone: 'warn' | 'info' | 'good'
  text: string
}

export interface MuscleAnalysis {
  /** False when no working set was logged in the last 14 days: there is nothing to read yet. */
  hasData: boolean
  rows: MuscleRow[]
  balances: Balance[]
  findings: Finding[]
  /** Effective sets of the last 7 days over every muscle, and the days on which anything was trained. */
  totalSets: number
  trainingDays: number
  /** Muscles in the good range / muscles that have a range at all. */
  inRange: number
}

const half = (value: number) => Math.round(value * 2) / 2

function sum(load: MuscleLoad, muscles: Muscle[]): number {
  return muscles.reduce((total, muscle) => total + (load[muscle] ?? 0), 0)
}

function statusOf(sets: number, min: number, max: number): MuscleStatus {
  if (sets <= 0) return 'none'
  if (sets < min) return 'low'
  return sets > max ? 'high' : 'good'
}

const PUSH: Muscle[] = ['chest', 'frontDelts', 'sideDelts', 'triceps']
const PULL: Muscle[] = ['lats', 'upperBack', 'rearDelts', 'biceps', 'trapezius']
const LOWER: Muscle[] = ['quadriceps', 'hamstrings', 'glutes', 'adductors', 'abductors', 'calves']
const UPPER: Muscle[] = [...PUSH, ...PULL, 'forearm']
const CHAIN_BACK: Muscle[] = ['hamstrings', 'glutes']

/** Two sides of a pair against each other; `lo`–`hi` is the ratio of a to b that still counts as balanced. */
function balance(
  key: string,
  label: string,
  aLabel: string,
  bLabel: string,
  a: number,
  b: number,
  lo: number,
  hi: number,
  aLowNote: string,
  bLowNote: string,
  okNote: string,
): Balance {
  const total = half(a) + half(b)
  let verdict: BalanceVerdict = 'balanced'
  if (total === 0) verdict = 'none'
  else if (b === 0 || (a > 0 && a / b > hi)) verdict = 'b-low'
  else if (a === 0 || a / b < lo) verdict = 'a-low'
  const note = verdict === 'none' ? 'Bu dönemde ikisi de çalışılmadı.' : verdict === 'a-low' ? aLowNote : verdict === 'b-low' ? bLowNote : okNote
  return { key, label, aLabel, bLabel, a: half(a), b: half(b), verdict, note }
}

/** The names of some muscles as a sentence part: "Göğüs, kanat (lat) ve baldır". */
function names(muscles: Muscle[]): string {
  const labels = muscles.map((muscle) => muscleLabel(muscle).toLocaleLowerCase('tr-TR'))
  if (labels.length <= 1) return labels[0] ?? ''
  return `${labels.slice(0, -1).join(', ')} ve ${labels[labels.length - 1]}`
}

/**
 * Reads the last week of logged sets against the weekly ranges: which muscles got too little, enough or too much,
 * how often each was trained, how the week compares with the one before, and whether pushing and pulling, upper and
 * lower body, and the front and back of the legs are in proportion. Warm-ups never count (see {@link loggedLoad}).
 */
export function analyseMuscles(logs: WorkoutLog[], byId: Map<string, PlanExercise>, today: string): MuscleAnalysis {
  const daily: { date: string; load: MuscleLoad }[] = []
  for (let back = 0; back < 30; back += 1) {
    const date = addDays(today, -back)
    daily.push({ date, load: loggedLoad(logs, byId, date, date) })
  }
  const week = daily.slice(0, 7)
  const before = daily.slice(7, 14)
  const total = (days: typeof daily): MuscleLoad => {
    const load: MuscleLoad = {}
    for (const { load: day } of days) {
      for (const [muscle, value] of Object.entries(day) as [Muscle, number][]) load[muscle] = (load[muscle] ?? 0) + value
    }
    return load
  }
  const thisWeek = total(week)
  const lastWeek = total(before)
  const hasData = Object.values(thisWeek).some((value) => (value ?? 0) > 0) || Object.values(lastWeek).some((value) => (value ?? 0) > 0)

  const rows: MuscleRow[] = MUSCLES.map(({ value: muscle }) => {
    const { min, max } = WEEKLY_TARGETS[muscle]
    const sets = half(thisWeek[muscle] ?? 0)
    const lastIndex = daily.findIndex(({ load }) => (load[muscle] ?? 0) >= 1)
    return {
      muscle,
      label: muscleLabel(muscle),
      sets,
      previous: half(lastWeek[muscle] ?? 0),
      days: week.filter(({ load }) => (load[muscle] ?? 0) >= 1).length,
      lastDaysAgo: lastIndex === -1 ? null : lastIndex,
      status: statusOf(sets, min, max),
      min,
      max,
    }
  })

  const balances: Balance[] = [
    balance(
      'itis-cekis',
      'İtiş ve çekiş',
      'İtiş (göğüs, omuz, triceps)',
      'Çekiş (sırt, arka omuz, biceps)',
      sum(thisWeek, PUSH),
      sum(thisWeek, PULL),
      0.6,
      1.2,
      'İtiş çekişin gerisinde; göğüs ve omuz çalışmasını artırmak dengeyi toparlar.',
      'Çekiş itişin gerisinde; sırt ve arka omuz hareketleri omuz sağlığı için de önemli. Çekişi artır.',
      'İtiş ve çekiş dengede.',
    ),
    balance(
      'ust-alt',
      'Üst ve alt vücut',
      'Üst vücut',
      'Alt vücut',
      sum(thisWeek, UPPER),
      sum(thisWeek, LOWER),
      1,
      2.5,
      'Üst vücut alt vücudun gerisinde.',
      'Alt vücut üst vücudun çok gerisinde; bacak ve kalça setlerini artır.',
      'Üst ve alt vücut dengede.',
    ),
    balance(
      'bacak-zinciri',
      'Bacakta ön ve arka',
      'Ön bacak',
      'Arka zincir (arka bacak, kalça)',
      sum(thisWeek, ['quadriceps']),
      sum(thisWeek, CHAIN_BACK),
      0.5,
      1.3,
      'Ön bacak arka zincirin gerisinde.',
      'Arka zincir ön bacağın gerisinde; arka bacak ve kalça hareketi ekle (sakatlık riskini de azaltır).',
      'Bacağın önü ve arkası dengede.',
    ),
  ]

  const findings: Finding[] = []
  if (hasData) {
    const worked = rows.filter((row) => row.sets > 0)
    const none = rows.filter((row) => row.status === 'none' && row.min >= 8).map((row) => row.muscle)
    const low = rows
      .filter((row) => row.status === 'low' && row.min >= 6)
      .sort((a, b) => a.sets / a.min - b.sets / b.min)
      .slice(0, 4)
    const high = rows.filter((row) => row.status === 'high')
    const once = rows.filter((row) => TWICE_A_WEEK.includes(row.muscle) && row.days === 1 && row.sets >= row.min)

    if (none.length > 0) findings.push({ tone: 'warn', text: `Son 7 günde hiç çalışılmayan büyük kaslar: ${names(none)}.` })
    for (const row of low) {
      findings.push({
        tone: 'warn',
        text: `${row.label} az: ${row.sets.toLocaleString('tr-TR')} set, haftada en az ${row.min} set önerilir.`,
      })
    }
    if (high.length > 0) {
      findings.push({
        tone: 'info',
        text: `${names(high.map((row) => row.muscle))} üst sınırın (${high.length === 1 ? high[0].max : 'kasa göre 10–20'} set) üstünde; fazlası toparlanmayı zorlar, artık getirisi azalır.`,
      })
    }
    if (once.length > 0) {
      findings.push({
        tone: 'info',
        text: `${names(once.map((row) => row.muscle))} haftada tek günde çalışılmış; aynı hacmi iki güne bölmek genelde daha iyi sonuç verir.`,
      })
    }
    for (const entry of balances) {
      if (entry.verdict === 'a-low' || entry.verdict === 'b-low') findings.push({ tone: 'warn', text: entry.note })
    }
    const surged = rows.filter((row) => row.previous > 0 && row.sets - row.previous >= 4 && row.sets >= row.previous * 1.5)
    if (surged.length > 0) {
      findings.push({
        tone: 'info',
        text: `${names(surged.map((row) => row.muscle))} geçen haftaya göre bir anda arttı; hacmi kademeli yükseltmek yaralanma riskini azaltır.`,
      })
    }
    if (findings.length === 0 && worked.length > 0) {
      findings.push({ tone: 'good', text: 'Bu hafta kas hacmi ve denge yerinde görünüyor; bu düzeni sürdür.' })
    }
  }

  const ranged = rows.filter((row) => row.status !== 'none' || row.min >= 8)
  return {
    hasData,
    rows,
    balances,
    findings,
    totalSets: half(sum(thisWeek, MUSCLES.map((entry) => entry.value))),
    trainingDays: week.filter(({ load }) => Object.values(load).some((value) => (value ?? 0) > 0)).length,
    inRange: ranged.filter((row) => row.status === 'good').length,
  }
}

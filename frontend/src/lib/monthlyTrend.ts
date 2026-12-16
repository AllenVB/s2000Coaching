import { FIGURES, type FigureKey, type MonthlyRecord } from '@/types/monthlyRecord'

/**
 * Whether a change is progress. Which way is "better" depends on the goal, so only the figures whose direction is the
 * same for nearly everyone are judged: the muscle girths should grow, the waist should not. Weight, neck and hips
 * (and height) are shown with their change but no verdict, since they mean different things on a bulk and on a cut.
 */
const BETTER: Partial<Record<FigureKey, 'up' | 'down'>> = {
  shoulderCm: 'up',
  chestCm: 'up',
  armCm: 'up',
  thighCm: 'up',
  waistCm: 'down',
}

/** Figures that are not progress at all (an adult's height) are left out of the trends. */
const NOT_TRENDS: FigureKey[] = ['heightCm']

/** A change smaller than this is measuring noise, not change: a tape is read to the half centimetre at best. */
const STEADY_WITHIN: Record<'kg' | 'cm', number> = { kg: 0.3, cm: 0.4 }

export type Verdict = 'better' | 'worse' | 'steady' | 'neutral'

export interface TrendPoint {
  /** "YYYY-MM-DD": the day the table was taken. */
  date: string
  value: number
}

export interface FigureTrend {
  key: FigureKey
  label: string
  unit: string
  /** Oldest first; only the tables in which the figure was entered. */
  points: TrendPoint[]
  latest: TrendPoint
  /** The entry before the latest, null for a first one. */
  previous: TrendPoint | null
  /** Latest minus previous, null for a first entry. */
  change: number | null
  /** Latest minus the very first entry, null when there is only one. */
  sinceFirst: number | null
  /** Verdict on {@link change}. `neutral` where a direction means nothing without the goal. */
  verdict: Verdict | null
  /** Verdict on {@link sinceFirst}. */
  overall: Verdict | null
  highest: TrendPoint
  lowest: TrendPoint
}

export function verdictOf(key: FigureKey, unit: string, change: number | null): Verdict | null {
  if (change === null) return null
  const tolerance = STEADY_WITHIN[unit === 'kg' ? 'kg' : 'cm']
  if (Math.abs(change) < tolerance) return 'steady'
  const better = BETTER[key]
  if (!better) return 'neutral'
  return (change > 0) === (better === 'up') ? 'better' : 'worse'
}

/** Every figure the member has entered, as a trend over the days they were taken; the records may come in any order. */
export function trendsOf(records: MonthlyRecord[]): FigureTrend[] {
  const ordered = [...records].sort((a, b) => a.recordedOn.localeCompare(b.recordedOn))
  const trends: FigureTrend[] = []
  for (const figure of FIGURES) {
    if (NOT_TRENDS.includes(figure.key)) continue
    const points: TrendPoint[] = []
    for (const record of ordered) {
      const value = record[figure.key]
      if (value !== null) points.push({ date: record.recordedOn, value: Number(value) })
    }
    if (points.length === 0) continue
    const latest = points[points.length - 1]
    const previous = points.length > 1 ? points[points.length - 2] : null
    const change = previous ? round(latest.value - previous.value) : null
    const sinceFirst = points.length > 1 ? round(latest.value - points[0].value) : null
    trends.push({
      key: figure.key,
      label: figure.label,
      unit: figure.unit,
      points,
      latest,
      previous,
      change,
      sinceFirst,
      verdict: verdictOf(figure.key, figure.unit, change),
      overall: verdictOf(figure.key, figure.unit, sinceFirst),
      highest: points.reduce((best, point) => (point.value > best.value ? point : best)),
      lowest: points.reduce((best, point) => (point.value < best.value ? point : best)),
    })
  }
  return trends
}

export interface TrendSummary {
  better: number
  worse: number
  steady: number
  /** Changed, but with no verdict (weight, neck, hips). */
  neutral: number
}

/** How many figures moved the right way, the wrong way, or not at all since the entry before. */
export function summaryOf(trends: FigureTrend[]): TrendSummary {
  const summary: TrendSummary = { better: 0, worse: 0, steady: 0, neutral: 0 }
  for (const trend of trends) {
    if (trend.verdict) summary[trend.verdict] += 1
  }
  return summary
}

/** A change as people write it: a sign, a comma for the decimal, one place. "+1,2" "−0,8" "0". */
export function formatChange(change: number): string {
  const rounded = round(change)
  if (rounded === 0) return '0'
  const text = Math.abs(rounded).toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 1 })
  return `${rounded > 0 ? '+' : '−'}${text}`
}

/** "2026-08-07" as "7 Ağu"; short enough to sit under a point of a chart. */
export function shortDate(date: string): string {
  const names = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
  const month = Number(date.slice(5, 7))
  return `${Number(date.slice(8, 10))} ${names[month - 1] ?? date.slice(5, 7)}`
}

/** Whole days from one "YYYY-MM-DD" to a later one (calendar days, so a clock change does not matter). */
export function daysBetween(from: string, to: string): number {
  const day = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)))
  return Math.round((day(to) - day(from)) / 86_400_000)
}

function round(value: number): number {
  return Math.round(value * 10) / 10
}

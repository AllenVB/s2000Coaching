import { derive } from '@/shared/bodyMetrics'
import type { Activity } from '@/types/activity'
import { CHECK_IN_SCALES, type CheckIn } from '@/types/checkIn'
import type { Intake } from '@/types/intake'
import type { Measurement } from '@/types/measurement'
import type { MemberGender } from '@/types/member'
import { FIGURES, type MonthlyRecord } from '@/types/monthlyRecord'
import { targetsOf, type NutritionPlan } from '@/types/nutrition'

export interface Point {
  date: string
  value: number
}

/** One figure a student has entered (or that follows from them) over time: website MemberDataPage's Metric. */
export interface Metric {
  key: string
  label: string
  unit: string
  group: 'Aylık' | 'Haftalık' | 'Günlük'
  /** Worked out from the tape figures rather than measured. */
  estimate?: boolean
  decimals: number
  points: Point[]
}

export interface StudentRecords {
  gender: MemberGender | null
  heightCm: number | null
  records: MonthlyRecord[]
  measurements: Measurement[]
  checkIns: CheckIn[]
  activity: Activity[]
  intakes: Intake[]
  activePlan: NutritionPlan | null
}

const byDate = (points: Point[]) => [...points].sort((a, b) => a.date.localeCompare(b.date))

/** Every figure, as the website lists them: the monthly table and its estimates, the weekly ones, then the daily ones. */
export function metricsOf(data: StudentRecords): Metric[] {
  const records = [...data.records].sort((a, b) => a.recordedOn.localeCompare(b.recordedOn))
  const derived = new Map(records.map((record) => [record.id, derive(record, data.gender, data.heightCm)]))
  const list: Metric[] = FIGURES.map((figure) => ({
    key: `m-${figure.key}`,
    label: figure.label,
    unit: figure.unit,
    group: 'Aylık' as const,
    decimals: 1,
    points: records.flatMap((record) => (record[figure.key] === null ? [] : [{ date: record.recordedOn, value: Number(record[figure.key]) }])),
  }))
  const estimate = (key: string, label: string, unit: string, decimals: number, pick: (d: ReturnType<typeof derive>) => number | null): Metric => ({
    key,
    label,
    unit,
    group: 'Aylık',
    estimate: true,
    decimals,
    points: records.flatMap((record) => {
      const value = pick(derived.get(record.id)!)
      return value === null ? [] : [{ date: record.recordedOn, value }]
    }),
  })
  list.push(
    estimate('d-fat', 'Yağ yüzdesi', '%', 1, (d) => d.bodyFatPercent),
    estimate('d-leanpct', 'Yağsız kütle yüzdesi', '%', 1, (d) => d.leanMassPercent),
    estimate('d-leankg', 'Yağsız kütle', 'kg', 1, (d) => d.leanMassKg),
    estimate('d-ratio', 'Omuz / bel oranı', '', 2, (d) => d.shoulderWaistRatio),
    estimate('d-ffmi', 'FFMI', 'kg/m²', 1, (d) => d.ffmi),
    estimate('d-nffmi', 'FFMI (1,80 m’ye göre)', 'kg/m²', 1, (d) => d.normalizedFfmi),
  )
  list.push({
    key: 'w-weight',
    label: 'Kilo (haftalık tartı)',
    unit: 'kg',
    group: 'Haftalık',
    decimals: 1,
    points: byDate(data.measurements.map((row) => ({ date: row.measuredOn, value: Number(row.weightKg) }))),
  })
  for (const scale of CHECK_IN_SCALES) {
    list.push({
      key: `w-${scale.key}`,
      label: `${scale.label} (1–5)`,
      unit: '',
      group: 'Haftalık',
      decimals: 0,
      points: byDate(data.checkIns.map((row) => ({ date: row.weekStart, value: row[scale.key] }))),
    })
  }
  list.push({
    key: 'w-diet',
    label: 'Beslenmeye uyum',
    unit: '%',
    group: 'Haftalık',
    decimals: 0,
    points: byDate(data.checkIns.flatMap((row) => (row.dietAdherencePercent === null ? [] : [{ date: row.weekStart, value: row.dietAdherencePercent }]))),
  })
  list.push(
    {
      key: 'd-steps',
      label: 'Günlük adım',
      unit: 'adım',
      group: 'Günlük',
      decimals: 0,
      points: byDate(data.activity.flatMap((row) => (row.steps === null ? [] : [{ date: row.performedOn, value: row.steps }]))),
    },
    {
      key: 'd-cardio',
      label: 'Kardiyo süresi',
      unit: 'dk',
      group: 'Günlük',
      decimals: 0,
      points: byDate(data.activity.flatMap((row) => (row.cardioMinutes === null ? [] : [{ date: row.performedOn, value: row.cardioMinutes }]))),
    },
    {
      key: 'd-kcal',
      label: 'Günlük kalori',
      unit: 'kcal',
      group: 'Günlük',
      decimals: 0,
      points: byDate(data.intakes.map((row) => ({ date: row.consumedOn, value: row.calories }))),
    },
    {
      // Positive = over the target of the day type the student chose; days without a type or a target are left out.
      key: 'd-kcal-gap',
      label: 'Kalori − hedef (gün türüne göre)',
      unit: 'kcal',
      group: 'Günlük',
      decimals: 0,
      points: byDate(
        data.intakes.flatMap((row) => {
          const target = data.activePlan && row.dayType ? targetsOf(data.activePlan, row.dayType === 'DINLENME' ? 'REST' : 'TRAINING').calories : null
          return target === null ? [] : [{ date: row.consumedOn, value: row.calories - target }]
        }),
      ),
    },
    {
      key: 'd-water',
      label: 'Su',
      unit: 'L',
      group: 'Günlük',
      decimals: 1,
      points: byDate(data.intakes.flatMap((row) => (row.waterLiters === null ? [] : [{ date: row.consumedOn, value: Number(row.waterLiters) }]))),
    },
  )
  return list
}

/** The latest value and how far it moved from the first: "82,4 kg · −3,1". Null with no points. */
export function changeOf(metric: Metric): { last: number; change: number | null } | null {
  if (metric.points.length === 0) return null
  const first = metric.points[0].value
  const last = metric.points[metric.points.length - 1].value
  return { last, change: metric.points.length > 1 ? last - first : null }
}

/** "82,4", "-3,1": Turkish decimals with the metric's own precision. */
export function valueText(value: number, decimals: number): string {
  return value.toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: decimals })
}

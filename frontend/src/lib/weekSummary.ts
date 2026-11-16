/**
 * What a member's week looked like in their own numbers, for the coach answering that week's check-in: how many
 * workouts against the plan, where the weight went, how often food was logged, how much they moved. Pure, so it can
 * be tested without the pages; the weeks run Monday to Sunday, as check-ins do.
 */
export interface WeekInput {
  /** ISO date of the Monday the check-in is about. */
  weekStart: string
  workoutDates: string[]
  /** Training days in the active plan; null when there is no plan. */
  plannedPerWeek: number | null
  measurements: { measuredOn: string; weightKg: number; waistCm: number | null }[]
  intake: { consumedOn: string; calories: number }[]
  activity: { performedOn: string; steps: number | null; cardioMinutes: number | null }[]
}

export interface WeekSummary {
  workouts: number
  plannedPerWeek: number | null
  /** The last weight of the week (or before it), and how it moved since the last one before the week. */
  weightKg: number | null
  weightChangeKg: number | null
  waistChangeCm: number | null
  foodDays: number
  averageCalories: number | null
  averageSteps: number | null
  cardioMinutes: number
}

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const round1 = (value: number) => Math.round(value * 10) / 10

export function summariseWeek(input: WeekInput): WeekSummary {
  const start = input.weekStart
  const end = addDays(start, 6)
  const inWeek = (date: string) => date >= start && date <= end

  const workouts = new Set(input.workoutDates.filter(inWeek)).size

  const byDate = [...input.measurements].sort((a, b) => a.measuredOn.localeCompare(b.measuredOn))
  const before = byDate.filter((entry) => entry.measuredOn < start).at(-1) ?? null
  const latest = byDate.filter((entry) => entry.measuredOn <= end).at(-1) ?? null
  const measuredThisWeek = latest !== null && inWeek(latest.measuredOn)
  const weightChangeKg = measuredThisWeek && before ? round1(latest.weightKg - before.weightKg) : null
  const waistChangeCm =
    measuredThisWeek && before && latest.waistCm != null && before.waistCm != null ? round1(latest.waistCm - before.waistCm) : null

  const foodByDay = new Map<string, number>()
  for (const entry of input.intake.filter((item) => inWeek(item.consumedOn))) {
    foodByDay.set(entry.consumedOn, (foodByDay.get(entry.consumedOn) ?? 0) + entry.calories)
  }
  const foodDays = foodByDay.size
  const averageCalories = foodDays > 0 ? Math.round([...foodByDay.values()].reduce((a, b) => a + b, 0) / foodDays) : null

  const moves = input.activity.filter((item) => inWeek(item.performedOn))
  const stepDays = moves.filter((item) => item.steps != null)
  const averageSteps =
    stepDays.length > 0 ? Math.round(stepDays.reduce((total, item) => total + (item.steps ?? 0), 0) / stepDays.length) : null
  const cardioMinutes = moves.reduce((total, item) => total + (item.cardioMinutes ?? 0), 0)

  return {
    workouts,
    plannedPerWeek: input.plannedPerWeek,
    weightKg: measuredThisWeek ? latest.weightKg : null,
    weightChangeKg,
    waistChangeCm,
    foodDays,
    averageCalories,
    averageSteps,
    cardioMinutes,
  }
}

const number = (value: number) => value.toLocaleString('tr-TR', { maximumFractionDigits: 1 })

/** A first draft of the coach's answer, in the coach's voice to the member; the coach edits it before sending. */
export function draftReply(summary: WeekSummary): string {
  const parts: string[] = []
  if (summary.plannedPerWeek) {
    parts.push(`Bu hafta ${summary.workouts}/${summary.plannedPerWeek} antrenman yaptın.`)
  } else if (summary.workouts > 0) {
    parts.push(`Bu hafta ${summary.workouts} antrenman yaptın.`)
  } else {
    parts.push('Bu hafta antrenman kaydın yok.')
  }
  if (summary.weightKg != null && summary.weightChangeKg != null) {
    const change = summary.weightChangeKg
    const direction = change === 0 ? 'değişmedi' : change < 0 ? `${number(-change)} kg düştü` : `${number(change)} kg arttı`
    parts.push(`Kilon ${direction} (${number(summary.weightKg)} kg).`)
  } else if (summary.weightKg == null) {
    parts.push('Bu hafta tartı ölçümü girmedin.')
  }
  if (summary.waistChangeCm != null && summary.waistChangeCm !== 0) {
    parts.push(`Bel ${summary.waistChangeCm < 0 ? `${number(-summary.waistChangeCm)} cm inceldi` : `${number(summary.waistChangeCm)} cm arttı`}.`)
  }
  if (summary.foodDays > 0 && summary.averageCalories != null) {
    parts.push(`${summary.foodDays} gün beslenme kaydı var, ortalama ${number(summary.averageCalories)} kcal.`)
  }
  if (summary.averageSteps != null) {
    parts.push(`Günlük ortalama ${number(summary.averageSteps)} adım.`)
  }
  return parts.join(' ')
}

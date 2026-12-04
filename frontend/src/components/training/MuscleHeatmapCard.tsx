import { useMemo, useState } from 'react'

import { MuscleHeatmap } from '@/components/training/MuscleHeatmap'
import { todayIso } from '@/lib/date'
import { loggedLoad, planExercisesById, plannedLoad, type MuscleLoad } from '@/lib/muscleMap'
import { addDays } from '@/lib/weeklyNutrition'
import type { TrainingPlan, WorkoutLog } from '@/types/training'

type Period = 'hafta' | 'ay' | 'plan'

const PERIODS: { value: Period; label: string }[] = [
  { value: 'hafta', label: 'Son 7 gün' },
  { value: 'ay', label: 'Son 30 gün' },
  { value: 'plan', label: 'Plan' },
]

function isEmpty(load: MuscleLoad): boolean {
  return !Object.values(load).some((value) => (value ?? 0) > 0)
}

/**
 * "Kas Haritası": which muscles the logged sets of the last week or month worked, or what a week of the current plan
 * asks of them, on a body that turns. Opens on the shortest period that has sets in it. `who` words it for the member
 * or for the coach.
 */
export function MuscleHeatmapCard({
  logs,
  plans,
  activePlan,
  who = 'member',
}: {
  logs: WorkoutLog[]
  /** Every plan whose sets may be in the logs (the coach has them all; the member has the current one). */
  plans: (TrainingPlan | null | undefined)[]
  activePlan: TrainingPlan | null | undefined
  who?: 'member' | 'coach'
}) {
  const loads = useMemo(() => {
    const today = todayIso()
    const byId = planExercisesById(plans)
    return {
      hafta: loggedLoad(logs, byId, addDays(today, -6), today),
      ay: loggedLoad(logs, byId, addDays(today, -29), today),
      plan: plannedLoad(activePlan),
    }
  }, [logs, plans, activePlan])
  const [period, setPeriod] = useState<Period>(() => (!isEmpty(loads.hafta) ? 'hafta' : !isEmpty(loads.ay) ? 'ay' : 'plan'))
  const load = loads[period]
  const you = who === 'member'

  const caption =
    period === 'plan'
      ? `${you ? 'Planına' : 'Öğrencinin planına'} göre bir haftada her kasa düşen çalışma seti (her gün bir kez yapılırsa).`
      : `${period === 'hafta' ? 'Son 7 günde' : 'Son 30 günde'} ${you ? 'girdiğin' : 'girilen'} çalışma setleri, kaslara dağıtılmış. Isınma setleri sayılmaz.`

  return (
    <section aria-labelledby="kas-haritasi" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="kas-haritasi" className="text-sm font-bold uppercase tracking-wider text-text-primary">
          Kas Haritası
        </h2>
      </div>
      <p className="mb-4 text-xs leading-relaxed text-text-secondary">{caption}</p>

      <div role="group" aria-label="Dönem" className="mb-5 flex flex-wrap gap-2">
        {PERIODS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setPeriod(option.value)}
            aria-pressed={period === option.value}
            className={`min-h-10 rounded-full border px-4 text-xs font-semibold transition-colors ${
              period === option.value ? 'border-primary bg-primary/15 text-primary' : 'border-border text-text-secondary hover:text-text-primary'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {isEmpty(load) ? (
        <p className="mb-4 rounded-xl border border-dashed border-border-strong p-3 text-xs text-text-muted">
          {period === 'plan'
            ? 'Planda kas grubu bilinen bir hareket yok.'
            : `Bu dönemde ${you ? 'girdiğin' : 'girilmiş'} antrenman seti yok.`}
        </p>
      ) : null}

      <MuscleHeatmap load={load} />
    </section>
  )
}

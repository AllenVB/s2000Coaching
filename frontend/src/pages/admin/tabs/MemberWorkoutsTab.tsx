import { useMemberPlans, useMemberTrainingStats, useMemberWorkoutLogs } from '@/api/trainingApi'
import { MuscleAnalysisCard } from '@/components/training/MuscleAnalysisCard'
import { MuscleHeatmapCard } from '@/components/training/MuscleHeatmapCard'
import { TrainingStatsView } from '@/components/training/TrainingStatsView'
import { WorkoutReactionBar } from '@/components/training/WorkoutReaction'
import { formatDate } from '@/lib/date'
import { useMemberDetail } from '@/pages/admin/MemberDetailPage'
import type { SetLog } from '@/types/training'

/** What the student logged: the muscle map, each session with its sets, reps and loads, then the trends across them. */
export function MemberWorkoutsTab() {
  const { member } = useMemberDetail()
  const { data: logs } = useMemberWorkoutLogs(member.id)
  const { data: stats } = useMemberTrainingStats(member.id)
  const { data: plans } = useMemberPlans(member.id)

  return (
    <div className="space-y-6">
      {logs && plans ? (
        <>
          <MuscleHeatmapCard logs={logs} plans={plans} activePlan={plans.find((plan) => plan.active) ?? null} who="coach" />
          <MuscleAnalysisCard logs={logs} plans={plans} who="coach" />
        </>
      ) : null}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-4 border-b border-border pb-3 text-sm font-bold uppercase tracking-wider text-text-primary">
          Girilen antrenmanlar
        </h2>
        {logs && logs.length > 0 ? (
          <ul className="space-y-2">
            {logs.slice(0, 30).map((log) => (
              <li
                key={log.id}
                className="rounded-xl border border-border bg-surface-elevated px-4 py-3 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-text-primary">{log.dayName}</span>
                  <span className="text-xs text-text-muted">{formatDate(log.performedOn)}</span>
                </div>
                <p className="mt-1 text-xs text-text-secondary">
                  {log.sets.length} set
                  {log.note ? ` · ${log.note}` : ''}
                </p>
                <SetBreakdown sets={log.sets} />
                <WorkoutReactionBar memberId={member.id} log={log} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm italic text-text-muted">Henüz antrenman kaydı yok. Öğrenci, aktif planındaki günleri Planlarım'daki + ile girer.</p>
        )}
      </section>

      {stats ? <TrainingStatsView stats={stats} /> : null}
    </div>
  )
}

/**
 * What the member actually entered, grouped by exercise: the set count, the reps and the load.
 * A set count alone cannot be coached from — whether the weight went up is the whole point —
 * so the numbers are shown rather than summarised away. Repeated identical sets collapse
 * ("3 × 10 × 80 kg") because that is how a session is read on paper.
 */
function SetBreakdown({ sets }: { sets: SetLog[] }) {
  if (sets.length === 0) {
    return null
  }

  const byExercise = new Map<string, SetLog[]>()
  for (const set of sets) {
    const name = set.exerciseName || 'Hareket'
    const list = byExercise.get(name)
    if (list) {
      list.push(set)
    } else {
      byExercise.set(name, [set])
    }
  }

  return (
    <ul className="mt-2 space-y-1 border-t border-border pt-2">
      {[...byExercise.entries()].map(([name, rows]) => (
        <li key={name} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
          <span className="font-medium text-text-primary">{name}</span>
          <span className="text-text-secondary">{describeSets(rows)}</span>
        </li>
      ))}
    </ul>
  )
}

/** "3 × 10 × 80 kg" when the sets match, otherwise each set as "10 × 80 kg", joined. */
function describeSets(rows: SetLog[]): string {
  const parts = rows
    .slice()
    .sort((a, b) => a.setNumber - b.setNumber)
    .map((set) => describeSet(set))
  const first = parts[0]
  if (first !== undefined && parts.every((part) => part === first)) {
    return parts.length > 1 ? `${parts.length} × ${first}` : first
  }
  return parts.join(' · ')
}

function describeSet(set: SetLog): string {
  const load = set.weightKg === null ? 'vücut ağırlığı' : `${set.weightKg} kg`
  const rpe = set.rpe === null ? '' : ` (RPE ${set.rpe})`
  return `${set.reps} × ${load}${rpe}`
}

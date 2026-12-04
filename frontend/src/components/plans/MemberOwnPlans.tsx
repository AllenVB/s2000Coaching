import { useMemberOwnPlans } from '@/api/trainingApi'
import type { PlanExercise } from '@/types/training'

function prescription(exercise: PlanExercise): string {
  const perSet = exercise.setReps && exercise.setReps.length > 0 ? exercise.setReps : Array.from({ length: exercise.setCount }, () => exercise.reps)
  const sets = perSet.every((reps) => reps === perSet[0]) ? `${perSet.length} × ${perSet[0]}` : perSet.join(' · ')
  return exercise.restSeconds != null ? `${sets} · ${exercise.restSeconds} sn` : sets
}

/**
 * The programmes the student wrote in the app, next to the coach's: shown read only, so the coach knows what else
 * the student trains. Their logged sessions are in the student's workouts like any other.
 */
export function MemberOwnPlans({ memberId }: { memberId: string }) {
  const { data: plans, isError, error } = useMemberOwnPlans(memberId)
  if (isError) return <p className="text-xs text-error">Öğrencinin kendi programları yüklenemedi: {error.message}</p>
  if (!plans || plans.length === 0) return null
  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="mb-1 text-sm font-bold uppercase tracking-wider text-text-primary">Öğrencinin kendi programları</h2>
      <p className="mb-4 text-xs text-text-muted">Öğrenci bunları uygulamada kendisi yazdı; görebilirsin, değiştiremezsin.</p>
      <ul className="space-y-3">
        {plans.map((plan) => (
          <li key={plan.id} className="rounded-xl border border-border bg-surface-elevated px-4 py-3">
            <p className="font-semibold text-text-primary">{plan.name}</p>
            <div className="mt-2 space-y-2">
              {[...plan.days]
                .sort((a, b) => a.dayOrder - b.dayOrder)
                .map((day) => (
                  <div key={day.id}>
                    <p className="text-xs font-bold uppercase tracking-wide text-primary">{day.name}</p>
                    {day.exercises.length === 0 ? <p className="text-xs text-text-muted">Hareket yok</p> : null}
                    <ul className="text-sm text-text-secondary">
                      {[...day.exercises]
                        .sort((a, b) => a.displayOrder - b.displayOrder)
                        .map((exercise) => (
                          <li key={exercise.id}>
                            {exercise.exercise.name} · {prescription(exercise)}
                          </li>
                        ))}
                    </ul>
                  </div>
                ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

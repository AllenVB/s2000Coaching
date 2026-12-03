import { Link, useParams } from 'react-router-dom'

import { useMyTrainingPlan } from '@/api/trainingApi'
import { MemberExerciseImage } from '@/components/training/ExerciseImage'
import { ExerciseVideo } from '@/components/training/ExerciseVideo'
import { ExerciseProgressLine } from '@/components/training/ExerciseProgressLine'
import { RestTimer } from '@/components/training/RestTimer'
import { SetTypeInfo } from '@/components/training/SetTypeInfo'
import { ArrowLeftIcon } from '@/components/ui/icons'
import { clusterOfSet, clusterText, dropText, setTypeName, setTypeShort, supersetLabels, weightPercentText } from '@/types/training'

/** One day of the assigned programme, to read: the exercises with their image, video, sets and notes. */
export function MemberWorkoutDayPage() {
  const { dayId } = useParams<{ dayId: string }>()
  const { data: plan, isLoading } = useMyTrainingPlan()
  const day = plan?.days.find((candidate) => candidate.id === dayId)

  if (isLoading) {
    return <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />
  }
  if (!day) {
    return (
      <>
        <BackLink />
        <p className="rounded-2xl border border-border bg-surface p-6 text-sm italic text-text-muted">
          Bu antrenman günü programında bulunamadı.
        </p>
      </>
    )
  }
  // A1/A2 beside exercises done back to back (a superset).
  const supersets = supersetLabels(day.exercises)

  return (
    <>
      <BackLink />
      <div className="mb-6">
        <h1 className="font-display text-2xl font-extrabold uppercase tracking-tight text-text-primary sm:text-3xl">
          {day.name}
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          Programı koçun hazırladı. Yaptığın tekrar ve kiloları{' '}
          <Link to={`/uye/planlarim?sekme=antrenman&gorunum=gir&gun=${day.id}`} className="font-semibold text-primary hover:underline">
            bu günü kaydet
          </Link>{' '}
          ile girersin.
        </p>
      </div>

      <div className="space-y-4">
        {day.exercises.map((planExercise, exerciseIndex) => {
          const superset = supersets.get(planExercise.id)
          const next = planExercise.supersetWithNext && superset ? day.exercises[exerciseIndex + 1] : undefined
          return (
          <section
            key={planExercise.id}
            className={`rounded-2xl border bg-surface p-5 ${superset ? 'border-primary/40' : 'border-border'}`}
          >
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="flex items-center gap-2 font-semibold text-text-primary">
                {superset ? (
                  <span className="rounded-md bg-primary/15 px-1.5 py-0.5 text-xs font-bold text-primary" title="Süper set">
                    {superset}
                  </span>
                ) : null}
                {planExercise.exercise.name}
              </h2>
              {planExercise.targetWeightKg !== null ? (
                <span className="text-xs text-text-muted">Hedef: {planExercise.targetWeightKg} kg</span>
              ) : null}
            </div>

            <MemberExerciseImage exercise={planExercise.exercise} />

            <ExerciseProgressLine history={planExercise.weightHistory} />

            {planExercise.note ? (
              <p className="mb-3 text-xs leading-relaxed text-text-secondary">{planExercise.note}</p>
            ) : null}

            <div className="mb-3">
              <ExerciseVideo exercise={planExercise.exercise} />
            </div>

            {next ? (
              <p className="mb-3 rounded-lg bg-primary/10 px-3 py-2 text-xs leading-relaxed text-text-primary">
                <span className="font-semibold text-primary">Süper set:</span> bu hareketi bitirince dinlenmeden{' '}
                <span className="font-semibold">{next.exercise.name}</span> hareketine geç; dinlenmeyi ikisinden sonra ver.
              </p>
            ) : null}

            <ul className="space-y-1.5">
              {Array.from({ length: planExercise.setCount }, (_unused, index) => {
                const drop = planExercise.drops?.[index]
                const cluster = clusterOfSet(planExercise, index)
                return (
                  <li key={index} className="text-sm">
                    <div className="flex items-center gap-3">
                      <span className="w-12 shrink-0 text-xs font-semibold uppercase tracking-wider text-text-muted">
                        {index + 1}. set
                      </span>
                      <span className="flex shrink-0 flex-col leading-tight">
                        <span className="whitespace-nowrap text-text-primary">{repsText(planExercise.setReps?.[index] || planExercise.reps)}</span>
                        {planExercise.setWeightPercents?.[index] != null ? (
                          <span className="whitespace-nowrap text-xs font-semibold text-text-secondary" title="Çalışma setindeki ağırlığa göre">
                            {weightPercentText(planExercise.setWeightPercents[index]!, planExercise.targetWeightKg)}
                          </span>
                        ) : null}
                      </span>
                      <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                        <SetKind type={planExercise.setTypes?.[index]} />
                        {cluster ? (
                          <span className="rounded-full border border-border px-2 py-0.5 text-xs font-semibold text-text-secondary">küme</span>
                        ) : null}
                      </span>
                    </div>
                    {drop ? <p className="ml-15 mt-0.5 text-xs text-text-secondary">↳ {dropText(drop)}</p> : null}
                  </li>
                )
              })}
            </ul>

            {(planExercise.clusters ?? []).map((cluster) => (
              <div key={`${cluster.fromSet}-${cluster.toSet}`} className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-elevated px-3 py-2">
                <p className="text-xs text-text-secondary">{clusterText(cluster)}.</p>
                <RestTimer seconds={cluster.restSeconds} exerciseName={planExercise.exercise.name} />
              </div>
            ))}

            {planExercise.restSeconds && !next ? (
              <div className="mt-3">
                <RestTimer seconds={planExercise.restSeconds} exerciseName={planExercise.exercise.name} />
              </div>
            ) : null}
          </section>
          )
        })}
        {day.exercises.length === 0 ? (
          <p className="rounded-2xl border border-border bg-surface p-6 text-sm italic text-text-muted">
            Bu güne henüz egzersiz eklenmedi.
          </p>
        ) : null}
      </div>
    </>
  )
}

/** "12" and "8-10" are repetitions; "60 sn" or "AMRAP" already say what they are. */
function repsText(value: string): string {
  return /^[\d\s\-–]+$/.test(value) ? `${value} tekrar` : value
}

/** The set's kind with its "i" (how to do it), a working set's "çalışma" included, so every set says what it asks. */
function SetKind({ type }: { type: string | undefined }) {
  const marked = setTypeShort(type) !== ''
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
          marked ? 'bg-primary/10 text-primary' : 'bg-surface-elevated text-text-secondary'
        }`}
      >
        {setTypeName(type)}
      </span>
      <SetTypeInfo type={type} />
    </span>
  )
}

function BackLink() {
  return (
    <Link
      to="/uye/planlarim"
      className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-text-muted transition-colors hover:text-text-primary"
    >
      <ArrowLeftIcon className="h-3.5 w-3.5" />
      Planlarım
    </Link>
  )
}

import { useState } from 'react'

import { useUpdateExercise } from '@/api/trainingApi'
import { Button } from '@/components/ui/Button'
import { groupMuscles, suggestMuscles, type MuscleSet } from '@/lib/muscleSuggest'
import { MUSCLES, muscleLabel, type Exercise, type Muscle } from '@/types/training'

type Role = 'primary' | 'secondary' | null

function roleOf(set: MuscleSet, muscle: Muscle): Role {
  if (set.primary.includes(muscle)) return 'primary'
  if (set.secondary.includes(muscle)) return 'secondary'
  return null
}

/** One tap moves a muscle along: none → main → helper → none. */
function cycle(set: MuscleSet, muscle: Muscle): MuscleSet {
  const role = roleOf(set, muscle)
  const primary = set.primary.filter((entry) => entry !== muscle)
  const secondary = set.secondary.filter((entry) => entry !== muscle)
  if (role === null) return { primary: [...primary, muscle], secondary }
  if (role === 'primary') return { primary, secondary: [...secondary, muscle] }
  return { primary, secondary }
}

function summary(set: MuscleSet): string {
  const main = set.primary.map(muscleLabel).join(', ')
  const helpers = set.secondary.map(muscleLabel).join(', ')
  return [main, helpers ? `yardımcı: ${helpers}` : ''].filter(Boolean).join(' · ')
}

/**
 * The muscles an exercise works, for the members' muscle map: what the coach named, or — until then — what its
 * group stands for. "Ada göre öner" fills them in from the exercise's name.
 */
export function ExerciseMuscleEditor({ exercise }: { exercise: Exercise }) {
  const updateExercise = useUpdateExercise()
  const named: MuscleSet = { primary: exercise.primaryMuscles ?? [], secondary: exercise.secondaryMuscles ?? [] }
  const hasNamed = named.primary.length + named.secondary.length > 0
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<MuscleSet>(named)

  const save = () =>
    updateExercise.mutate(
      {
        exerciseId: exercise.id,
        input: {
          name: exercise.name,
          muscleGroup: exercise.muscleGroup,
          note: exercise.note,
          videoUrl: exercise.videoUrl,
          primaryMuscles: draft.primary,
          secondaryMuscles: draft.secondary,
        },
      },
      { onSuccess: () => setEditing(false) },
    )

  if (!editing) {
    const shown = hasNamed ? named : groupMuscles(exercise.muscleGroup)
    return (
      <div className="mt-1 text-xs">
        <span className="text-text-muted">
          Kaslar{hasNamed ? '' : ' (gruptan)'}: {summary(shown) || 'yok'}
        </span>{' '}
        <button
          type="button"
          onClick={() => {
            setDraft(hasNamed ? named : suggestMuscles(exercise.name, exercise.muscleGroup))
            setEditing(true)
          }}
          className="font-semibold text-accent-orange hover:underline"
        >
          Kasları düzenle
        </button>
      </div>
    )
  }

  return (
    <div className="mt-2 space-y-2">
      <p className="text-xs text-text-muted">
        Dokundukça değişir: <strong className="text-text-primary">ana kas</strong> → yardımcı → yok. Ana kasın her
        seti 1, yardımcının yarım sayılır.
      </p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${exercise.name} kasları`}>
        {MUSCLES.map(({ value, label }) => {
          const role = roleOf(draft, value)
          return (
            <button
              key={value}
              type="button"
              aria-pressed={role !== null}
              onClick={() => setDraft(cycle(draft, value))}
              className={`h-8 rounded-full border px-3 text-xs font-semibold transition-colors ${
                role === 'primary'
                  ? 'border-primary bg-primary/20 text-primary'
                  : role === 'secondary'
                    ? 'border-primary/50 text-text-primary'
                    : 'border-border-strong text-text-muted hover:text-text-primary'
              }`}
            >
              {label}
              {role === 'secondary' ? ' · yardımcı' : ''}
            </button>
          )
        })}
      </div>
      {updateExercise.isError ? <p className="text-xs text-error">{updateExercise.error.message}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={updateExercise.isPending} onClick={save}>
          {updateExercise.isPending ? 'Kaydediliyor…' : 'Kaydet'}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(suggestMuscles(exercise.name, exercise.muscleGroup))}>
          Ada göre öner
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
          Vazgeç
        </Button>
      </div>
    </div>
  )
}

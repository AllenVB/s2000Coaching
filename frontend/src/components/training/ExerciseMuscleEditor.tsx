import { useState } from 'react'

import { useMuscleSuggestion, useUpdateExercise } from '@/api/trainingApi'
import { Button } from '@/components/ui/Button'
import {
  canSaveShares,
  SHARE_STEP,
  SHARE_TOTAL,
  shareOf,
  sharesText,
  sharesTotal,
  sourceNote,
  stepShare,
} from '@/lib/muscleShares'
import { MUSCLES, type Exercise, type MuscleShare } from '@/types/training'

/**
 * How an exercise's work splits between muscles, in percent, for the members' muscle map: the muscle with the largest
 * share counts a full set, the others in proportion. Until the coach sets it, the server reads it from the name (or
 * the group); "Ada göre öner" loads that suggestion into the editor.
 */
export function ExerciseMuscleEditor({ exercise }: { exercise: Exercise }) {
  const updateExercise = useUpdateExercise()
  const suggestion = useMuscleSuggestion()
  const named = exercise.muscleShares ?? []
  const effective = exercise.effectiveMuscleShares ?? named
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<MuscleShare[]>(effective)

  const save = (muscleShares: MuscleShare[]) =>
    updateExercise.mutate(
      {
        exerciseId: exercise.id,
        input: {
          name: exercise.name,
          muscleGroup: exercise.muscleGroup,
          note: exercise.note,
          videoUrl: exercise.videoUrl,
          muscleShares,
        },
      },
      { onSuccess: () => setEditing(false) },
    )

  const suggest = () =>
    suggestion.mutate(
      { name: exercise.name, muscleGroup: exercise.muscleGroup },
      { onSuccess: (result) => setDraft(result.muscleShares) },
    )

  if (!editing) {
    const note = sourceNote(exercise.muscleSource)
    return (
      <div className="mt-1 text-xs">
        <span className="text-text-muted">
          Kaslar{note ? ` (${note})` : ''}: {sharesText(effective) || 'yok'}
        </span>{' '}
        <button
          type="button"
          onClick={() => {
            setDraft(effective)
            setEditing(true)
          }}
          className="font-semibold text-accent-orange hover:underline"
        >
          Kasları düzenle
        </button>
      </div>
    )
  }

  const total = sharesTotal(draft)
  const saveable = canSaveShares(draft) && draft.length > 0

  return (
    <div className="mt-2 space-y-2">
      <p className="text-xs text-text-muted">
        Her kasın hareketteki payı, toplam <strong className="text-text-primary">%{SHARE_TOTAL}</strong>. En yüksek
        paylı kas setin tamamını, diğerleri payı oranında sayar (göğüs %60, triceps %20 → triceps üçte bir set).
      </p>
      <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2" aria-label={`${exercise.name} kas payları`}>
        {MUSCLES.map(({ value, label }) => {
          const share = shareOf(draft, value)
          return (
            <li
              key={value}
              className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1 text-xs ${
                share > 0 ? 'border-primary/60 text-text-primary' : 'border-border text-text-muted'
              }`}
            >
              <span className="min-w-0 truncate font-semibold">{label}</span>
              <span className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={`${label} payını azalt`}
                  disabled={share === 0}
                  onClick={() => setDraft(stepShare(draft, value, -SHARE_STEP))}
                  className="h-7 w-7 rounded-full border border-border-strong font-bold disabled:opacity-30"
                >
                  −
                </button>
                <span className="w-10 text-center font-bold tabular-nums">%{share}</span>
                <button
                  type="button"
                  aria-label={`${label} payını artır`}
                  disabled={share >= SHARE_TOTAL}
                  onClick={() => setDraft(stepShare(draft, value, SHARE_STEP))}
                  className="h-7 w-7 rounded-full border border-border-strong font-bold disabled:opacity-30"
                >
                  +
                </button>
              </span>
            </li>
          )
        })}
      </ul>
      <p className={`text-xs font-semibold ${total === SHARE_TOTAL ? 'text-success' : 'text-error'}`} role="status">
        Toplam %{total}
        {total === SHARE_TOTAL ? '' : ` — %${SHARE_TOTAL} olmalı`}
      </p>
      {updateExercise.isError ? <p className="text-xs text-error">{updateExercise.error.message}</p> : null}
      {suggestion.isError ? <p className="text-xs text-error">{suggestion.error.message}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={updateExercise.isPending || !saveable} onClick={() => save(draft)}>
          {updateExercise.isPending ? 'Kaydediliyor…' : 'Kaydet'}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={suggestion.isPending} onClick={suggest}>
          Ada göre öner
        </Button>
        {named.length > 0 ? (
          <Button type="button" size="sm" variant="ghost" disabled={updateExercise.isPending} onClick={() => save([])}>
            Ada göre bırak
          </Button>
        ) : null}
        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
          Vazgeç
        </Button>
      </div>
    </div>
  )
}

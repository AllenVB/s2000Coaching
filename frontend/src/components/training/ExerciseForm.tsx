import { useState } from 'react'

import { useAddPlanExercise, useDeletePlanExercise, useUpdatePlanExercise } from '@/api/trainingApi'
import { ExerciseImageEditor } from '@/components/training/ExerciseImage'
import { ExerciseVideoEditor } from '@/components/training/ExerciseVideoEditor'
import { SetTypeInfo } from '@/components/training/SetTypeInfo'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { inputClasses } from '@/components/ui/FormField'
import { PlusIcon, TrashIcon } from '@/components/ui/icons'
import { MAX_SETS, SET_TYPES, type PlanExercise, type SetType } from '@/types/training'

/** Changes whenever the saved prescription does, so a saved form restarts from what the server now holds. */
export function exerciseVersion(planExercise: PlanExercise): string {
  return [
    planExercise.exercise.name,
    (planExercise.setReps ?? []).join('|'),
    (planExercise.setTypes ?? []).join('|'),
    planExercise.reps,
    planExercise.setCount,
    planExercise.targetWeightKg,
    planExercise.restSeconds,
    planExercise.note,
  ].join('~')
}

/**
 * What the set boxes start with. One written per set shows as it was; one written the older way
 * (a count and a single free-text reps) shows that text in each of its sets, which is what
 * "3 × 8-10" means. A brand new exercise starts with one empty set: "1.set".
 */
function initialSets(planExercise: PlanExercise | undefined): string[] {
  if (!planExercise) {
    return ['']
  }
  const perSet = planExercise.setReps ?? []
  if (perSet.length > 0) {
    return perSet
  }
  return Array.from({ length: Math.max(1, planExercise.setCount) }, () => planExercise.reps)
}

/** Saved by the exercise form: either a new exercise for `dayId` or a change to `planExercise`. */
export function ExerciseForm({
  dayId,
  planExercise,
  onDone,
}: {
  dayId?: string
  planExercise?: PlanExercise
  /** Called after a successful save, so a row can close its editor. */
  onDone?: () => void
}) {
  const addExercise = useAddPlanExercise()
  const updateExercise = useUpdatePlanExercise()
  const removeExercise = useDeletePlanExercise()

  const [name, setName] = useState(planExercise?.exercise.name ?? '')
  const [sets, setSets] = useState<string[]>(() => initialSets(planExercise))
  // The kind of each set, kept the same length as the sets; a set the server knows nothing about is a working set.
  const [kinds, setKinds] = useState<SetType[]>(() =>
    initialSets(planExercise).map((_rep, index) => planExercise?.setTypes?.[index] ?? 'NORMAL'),
  )
  const [weight, setWeight] = useState(planExercise?.targetWeightKg != null ? String(planExercise.targetWeightKg) : '')
  const [rest, setRest] = useState(planExercise?.restSeconds != null ? String(planExercise.restSeconds) : '')
  const [note, setNote] = useState(planExercise?.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const [isConfirmingRemove, setConfirmingRemove] = useState(false)

  // An exercise written in the older style with more sets than there are boxes for cannot be
  // edited here without losing sets, so it can only be removed.
  const tooLong = planExercise !== undefined && sets.length > MAX_SETS
  const isPending = addExercise.isPending || updateExercise.isPending

  const setRep = (index: number, value: string) => setSets((current) => current.map((rep, at) => (at === index ? value : rep)))
  const addSet = () => {
    if (sets.length >= MAX_SETS) return
    setSets((current) => [...current, ''])
    setKinds((current) => [...current, 'NORMAL'])
  }
  const removeSet = (index: number) => {
    setSets((current) => current.filter((_rep, at) => at !== index))
    setKinds((current) => current.filter((_kind, at) => at !== index))
  }
  const setKind = (index: number, value: SetType) =>
    setKinds((current) => current.map((kind, at) => (at === index ? value : kind)))

  const save = (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)

    const typedName = name.trim()
    if (typedName === '') {
      setError('Egzersiz adını yaz.')
      return
    }
    // Empty sets at the end are the ones the coach decided not to add; a gap before a filled one is a mistake.
    const trimmed = sets.map((rep) => rep.trim())
    const last = trimmed.reduce((found, rep, index) => (rep !== '' ? index : found), -1)
    if (last < 0) {
      setError('En az 1.set için tekrar yaz.')
      return
    }
    const gap = trimmed.slice(0, last).findIndex((rep) => rep === '')
    if (gap >= 0) {
      setError(`${gap + 1}.set boş ama sonraki setler dolu; boş seti sil ya da doldur.`)
      return
    }
    const weightValue = weight.trim() === '' ? null : Number(weight.replace(',', '.'))
    const restValue = rest.trim() === '' ? null : Number(rest)
    if ((weightValue !== null && !(weightValue >= 0)) || (restValue !== null && !(restValue >= 0))) {
      setError('Hedef kg ve dinlenme saniyesi 0 ya da daha büyük bir sayı olmalı.')
      return
    }

    const input = {
      // The same name keeps the catalogue entry (and its video) by id; a new name finds or makes one.
      ...(planExercise && typedName === planExercise.exercise.name
        ? { exerciseId: planExercise.exercise.id }
        : { exerciseName: typedName }),
      setReps: trimmed.slice(0, last + 1),
      setTypes: kinds.slice(0, last + 1),
      targetWeightKg: weightValue,
      restSeconds: restValue,
      note: note.trim() || null,
    }

    if (planExercise) {
      updateExercise.mutate(
        { planExerciseId: planExercise.id, input },
        { onSuccess: () => onDone?.(), onError: (failure) => setError(failure.message) },
      )
    } else if (dayId) {
      addExercise.mutate(
        { dayId, input },
        {
          onSuccess: () => {
            setName('')
            setSets([''])
            setKinds(['NORMAL'])
            setWeight('')
            setRest('')
            setNote('')
          },
          onError: (failure) => setError(failure.message),
        },
      )
    }
  }

  const isNew = planExercise === undefined

  return (
    <form
      onSubmit={save}
      noValidate
      className={`rounded-xl border p-4 ${isNew ? 'border-dashed border-primary/50 bg-primary/5' : 'border-border bg-surface-elevated/50'}`}
    >
      <div className="flex items-start gap-2">
        <label className="min-w-0 flex-1">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-text-muted">
            {isNew ? 'Yeni egzersiz' : 'Egzersiz'}
          </span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            type="text"
            maxLength={120}
            placeholder="Egzersiz adı (örn. Incline Dumbbell Press)"
            aria-label={isNew ? 'Yeni egzersiz adı' : 'Egzersiz adı'}
            className={inputClasses}
            disabled={tooLong}
          />
        </label>
        {planExercise ? (
          <button
            type="button"
            onClick={() => setConfirmingRemove(true)}
            aria-label={`${planExercise.exercise.name} egzersizini sil`}
            className="mt-6 text-text-muted transition-colors hover:text-error"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {tooLong && planExercise ? (
        <p className="mt-3 text-xs text-text-secondary">
          {planExercise.setCount} set × {planExercise.reps} (eski biçim) — düzenlemek için egzersizi silip yeniden
          ekle.
        </p>
      ) : (
        <>
          <ul className="mt-3 space-y-2">
            {sets.map((rep, index) => (
              <li key={index} className="flex items-center gap-2">
                <span className="w-14 shrink-0 text-xs font-semibold text-text-secondary">{index + 1}.set</span>
                <input
                  value={rep}
                  onChange={(event) => setRep(index, event.target.value)}
                  type="text"
                  maxLength={16}
                  placeholder="Tekrar (örn. 8-10)"
                  aria-label={`${name.trim() || 'Egzersiz'} ${index + 1}.set tekrar`}
                  className={`${inputClasses} min-w-0 flex-1`}
                />
                <select
                  value={kinds[index] ?? 'NORMAL'}
                  onChange={(event) => setKind(index, event.target.value as SetType)}
                  aria-label={`${index + 1}.set türü`}
                  className={`${inputClasses} w-32 shrink-0 sm:w-44`}
                >
                  {SET_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
                <SetTypeInfo type={kinds[index]} />
                {index > 0 ? (
                  <button
                    type="button"
                    onClick={() => removeSet(index)}
                    aria-label={`${index + 1}.seti sil`}
                    className="text-text-muted transition-colors hover:text-error"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                ) : (
                  <span className="w-4" />
                )}
              </li>
            ))}
          </ul>

          <div className="mt-2">
            {sets.length < MAX_SETS ? (
              <button
                type="button"
                onClick={addSet}
                aria-label="Set ekle"
                className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-border-strong min-h-10 px-3 text-xs font-semibold uppercase tracking-wide text-text-secondary transition-colors hover:border-primary hover:text-primary"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Set ekle ({sets.length + 1}.set)
              </button>
            ) : (
              <span className="text-xs text-text-muted">En fazla {MAX_SETS} set</span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-[110px_130px_1fr]">
            <input
              value={weight}
              onChange={(event) => setWeight(event.target.value)}
              type="text"
              inputMode="decimal"
              placeholder="Hedef kg"
              aria-label="Hedef kilo"
              className={inputClasses}
            />
            <input
              value={rest}
              onChange={(event) => setRest(event.target.value)}
              type="text"
              inputMode="numeric"
              placeholder="Dinlenme sn"
              aria-label="Dinlenme saniyesi"
              className={inputClasses}
            />
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              type="text"
              maxLength={2000}
              placeholder="Not (üye görür)"
              aria-label="Egzersiz notu"
              className={`${inputClasses} col-span-2 sm:col-span-1`}
            />
          </div>

          {error ? (
            <p role="alert" className="mt-3 text-xs text-error">
              {error}
            </p>
          ) : null}

          <div className="mt-4">
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? 'Kaydediliyor…' : isNew ? 'Egzersizi Kaydet' : 'Güncelle'}
            </Button>
          </div>
        </>
      )}

      {planExercise ? (
        <>
          <ExerciseVideoEditor exercise={planExercise.exercise} />
          <ExerciseImageEditor exercise={planExercise.exercise} />
        </>
      ) : null}

      {isConfirmingRemove && planExercise ? (
        <ConfirmDialog
          title="Egzersizi Sil"
          confirmLabel="Evet, Sil"
          tone="danger"
          isPending={removeExercise.isPending}
          error={removeExercise.isError ? removeExercise.error.message : null}
          description={`"${planExercise.exercise.name}" egzersizini silmek istediğine emin misin? Bu egzersize girilmiş set kayıtları da silinir.`}
          onCancel={() => setConfirmingRemove(false)}
          onConfirm={() =>
            removeExercise.mutate({ planExerciseId: planExercise.id }, { onSuccess: () => setConfirmingRemove(false) })
          }
        />
      ) : null}
    </form>
  )
}

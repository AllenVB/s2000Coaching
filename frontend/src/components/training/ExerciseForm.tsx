import { useState } from 'react'

import { useTrainingSystems } from '@/api/trainingSystemsApi'
import { useAddPlanExercise, useDeletePlanExercise, useUpdatePlanExercise } from '@/api/trainingApi'
import { ExerciseImageEditor } from '@/components/training/ExerciseImage'
import { ExerciseVideoEditor } from '@/components/training/ExerciseVideoEditor'
import { SetTypeInfo } from '@/components/training/SetTypeInfo'
import { ClusterEditor, DropFields } from '@/components/training/SetSystemFields'
import {
  clustersToSend,
  defaultDrop,
  draftOfCluster,
  parseStep,
  type ClusterDraft,
  type DropDraft,
} from '@/lib/setSystemDrafts'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { inputClasses } from '@/components/ui/FormField'
import { PlusIcon, TrashIcon } from '@/components/ui/icons'
import {
  applyRepStep,
  MAX_SETS,
  SET_TYPES,
  type PlanExercise,
  type SetType,
} from '@/types/training'

/** Changes whenever the saved prescription does, so a saved form restarts from what the server now holds. */
export function exerciseVersion(planExercise: PlanExercise): string {
  return [
    planExercise.exercise.name,
    (planExercise.setReps ?? []).join('|'),
    (planExercise.setTypes ?? []).join('|'),
    JSON.stringify(planExercise.drops ?? []),
    JSON.stringify(planExercise.clusters ?? []),
    planExercise.supersetWithNext ? 'ss' : '',
    planExercise.system?.id ?? '',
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
  // How each drop set drops, kept the same length as the sets; null under the other sets.
  const [drops, setDrops] = useState<(DropDraft | null)[]>(() =>
    initialSets(planExercise).map((_rep, index) => planExercise?.drops?.[index] ?? null),
  )
  const [clusters, setClusters] = useState<ClusterDraft[]>(() => (planExercise?.clusters ?? []).map(draftOfCluster))
  const [superset, setSuperset] = useState(planExercise?.supersetWithNext ?? false)
  // The training system from the library this exercise is done with, or none.
  const [systemId, setSystemId] = useState(planExercise?.system?.id ?? '')
  const systems = useTrainingSystems()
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
    setDrops((current) => [...current, null])
  }
  const removeSet = (index: number) => {
    setSets((current) => current.filter((_rep, at) => at !== index))
    setKinds((current) => current.filter((_kind, at) => at !== index))
    setDrops((current) => current.filter((_drop, at) => at !== index))
    // A cluster that reached the removed set no longer holds together; it goes with it.
    setClusters((current) => current.filter((cluster) => cluster.toSet < index + 1 || cluster.fromSet > index + 1).map((cluster) =>
      cluster.fromSet > index + 1 ? { ...cluster, fromSet: cluster.fromSet - 1, toSet: cluster.toSet - 1 } : cluster,
    ))
  }
  const setKind = (index: number, value: SetType) => {
    setKinds((current) => current.map((kind, at) => (at === index ? value : kind)))
    // Choosing "drop set" opens its three boxes, started from the set's own reps; another kind closes them.
    setDrops((current) =>
      current.map((drop, at) => (at !== index ? drop : value === 'DROP' ? (drop ?? defaultDrop(sets[index] ?? '')) : null)),
    )
  }
  const setDrop = (index: number, value: DropDraft) => setDrops((current) => current.map((drop, at) => (at === index ? value : drop)))
  // A cluster's rep step fills its later sets from the first one (10 and -2 make 10, 8, 6).
  const applyStep = (cluster: ClusterDraft) => {
    const step = parseStep(cluster.step)
    if (step === null || Number.isNaN(step)) return
    setSets((current) => applyRepStep(current, { fromSet: cluster.fromSet, toSet: cluster.toSet, repStep: step }))
  }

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

    const kept = kinds.slice(0, last + 1)
    const sentDrops = kept.map((kind, index) => (kind === 'DROP' ? drops[index] ?? null : null))
    const missingDrop = sentDrops.findIndex((drop, index) => kept[index] === 'DROP' && (!drop || drop.reps.trim() === ''))
    if (missingDrop >= 0) {
      setError(`${missingDrop + 1}.set drop set: düşüş tekrarını yaz.`)
      return
    }
    const checkedClusters = clustersToSend(clusters, last + 1)
    if ('error' in checkedClusters) {
      setError(checkedClusters.error)
      return
    }

    const input = {
      // The same name keeps the catalogue entry (and its video) by id; a new name finds or makes one.
      ...(planExercise && typedName === planExercise.exercise.name
        ? { exerciseId: planExercise.exercise.id }
        : { exerciseName: typedName }),
      setReps: trimmed.slice(0, last + 1),
      setTypes: kept,
      drops: sentDrops.map((drop) => (drop ? { ...drop, reps: drop.reps.trim() } : null)),
      clusters: checkedClusters.clusters,
      supersetWithNext: superset,
      systemId: systemId || null,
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
            setDrops([null])
            setClusters([])
            setSystemId('')
            setSuperset(false)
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
          <p className="mt-3 text-xs text-text-muted">
            Her set için tekrar ve set türü.
          </p>
          <ul className="mt-2 space-y-2">
            {sets.map((rep, index) => (
              <li key={index}>
              {/* A grid, not a row of fixed widths: on a phone the reps box keeps room for "8-10" and the kind its name. */}
              {/* Phone: number, reps, "i" and delete on one line, the kind under them. Wider: all on one line. */}
              <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto_1rem] items-center gap-1.5 sm:grid-cols-[3.5rem_minmax(0,1fr)_11rem_auto_1rem] sm:gap-2">
                <span className="text-xs font-semibold text-text-secondary">{index + 1}.set</span>
                <input
                  value={rep}
                  onChange={(event) => setRep(index, event.target.value)}
                  type="text"
                  maxLength={16}
                  placeholder="Tekrar"
                  aria-label={`${name.trim() || 'Egzersiz'} ${index + 1}.set tekrar`}
                  className={`${inputClasses} min-w-0`}
                />
                <select
                  value={kinds[index] ?? 'NORMAL'}
                  onChange={(event) => setKind(index, event.target.value as SetType)}
                  aria-label={`${index + 1}.set türü`}
                  className={`${inputClasses} col-span-2 col-start-2 row-start-2 min-w-0 sm:col-span-1 sm:col-start-3 sm:row-start-1`}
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
              </div>
              {kinds[index] === 'DROP' && drops[index] ? (
                <div className="sm:pl-16">
                  <DropFields setNumber={index + 1} value={drops[index]!} onChange={(next) => setDrop(index, next)} />
                </div>
              ) : null}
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

          <ClusterEditor sets={sets.length} clusters={clusters} onChange={setClusters} onStep={applyStep} />

          <label className="mt-3 block rounded-lg border border-border p-3">
            <span className="block text-sm font-semibold text-text-primary">Antrenman sistemi</span>
            <span className="mb-2 block text-xs text-text-muted">
              6'lı set, piramit, A-B-A gibi bir sistemle yapılacaksa seç; öğrenci hareketin altında nasıl yapılacağını görür.
            </span>
            <select value={systemId} onChange={(event) => setSystemId(event.target.value)} className={inputClasses}>
              <option value="">Sistem yok</option>
              {(systems.data ?? []).map((system) => (
                <option key={system.id} value={system.id}>
                  {system.name}
                </option>
              ))}
              {planExercise?.system && !(systems.data ?? []).some((system) => system.id === planExercise.system!.id) ? (
                <option value={planExercise.system.id}>{planExercise.system.name}</option>
              ) : null}
            </select>
          </label>

          <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-lg border border-border p-3">
            <input
              type="checkbox"
              checked={superset}
              onChange={(event) => setSuperset(event.target.checked)}
              className="mt-0.5"
            />
            <span>
              <span className="block text-sm font-semibold text-text-primary">Sonraki hareketle süper set</span>
              <span className="block text-xs text-text-muted">
                Bu hareket ve listede altındaki hareket dinlenmeden art arda yapılır; dinlenme ikisinden sonra verilir.
              </span>
            </span>
          </label>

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

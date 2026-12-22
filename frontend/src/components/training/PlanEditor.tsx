import { DndContext, MeasuringStrategy, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useEffect, useMemo, useState } from 'react'

import {
  useAddPlanDay,
  useAdjustPlanWeights,
  useAddPlanExercise,
  useArrangeTrainingPlan,
  useDeletePlanDay,
  useDeletePlanExercise,
  useExercises,
  useRenamePlanDay,
} from '@/api/trainingApi'
import { moveColumn, moveItem, sameBoard, type Board } from '@/components/plans/boardLayout'
import { DragHandle, PlanDragOverlay } from '@/components/plans/DragParts'
import { columnsAndItems, useLiveDragOver, usePlanSensors } from '@/components/plans/dnd'
import { ExerciseForm, exerciseVersion } from '@/components/training/ExerciseForm'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { inputClasses } from '@/components/ui/FormField'
import { ChevronDownIcon, PencilIcon, PlusIcon, TrashIcon } from '@/components/ui/icons'
import { SetTypeInfo } from '@/components/training/SetTypeInfo'
import { DropFields } from '@/components/training/SetSystemFields'
import { defaultDrop, type DropDraft } from '@/lib/setSystemDrafts'
import {
  MAX_DAYS,
  MAX_SETS,
  SET_TYPES,
  prescriptionOf,
  setSystemsSummary,
  supersetLabels,
  type PlanDay,
  type PlanExercise,
  type SetType,
  type TrainingPlan,
} from '@/types/training'

/**
 * The training plan as cards, one per day, built by dragging: an exercise moves up or down its day or into another
 * day by its handle, and a day moves by the handle in its header. Each exercise is one line ("4 × 8-10 · 80 kg"), and
 * the pencil opens the full form for that line only. A new exercise is one line too: a name (the catalogue is
 * suggested), how many sets, how many reps, Enter. Every change is saved straight away; a rearrangement is sent whole,
 * so the server either takes all of it or none.
 */
export function PlanEditor({ plan }: { plan: TrainingPlan }) {
  const arrange = useArrangeTrainingPlan()
  const addDay = useAddPlanDay()
  const sensors = usePlanSensors()
  const serverBoard = useMemo(() => boardOf(plan), [plan])
  const [board, setBoard] = useState<Board>(serverBoard)
  const [active, setActive] = useState<{ id: string; kind: 'column' | 'item' } | null>(null)
  const [folded, setFolded] = useState<Set<string>>(new Set())

  // What the server holds wins whenever it changes, except in the middle of a drag.
  useEffect(() => {
    if (!active) {
      setBoard(serverBoard)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverBoard])

  const days = useMemo(() => new Map(plan.days.map((day) => [day.id, day])), [plan.days])
  const exercises = useMemo(
    () => new Map(plan.days.flatMap((day) => day.exercises).map((exercise) => [exercise.id, exercise])),
    [plan.days],
  )

  const commit = (next: Board) => {
    setBoard(next)
    if (sameBoard(next, serverBoard)) {
      return
    }
    arrange.mutate(
      { planId: plan.id, days: next.map((column) => ({ dayId: column.id, exerciseIds: column.items })) },
      { onError: () => setBoard(serverBoard) },
    )
  }

  const onDragStart = (event: DragStartEvent) => {
    const kind = event.active.data.current?.kind === 'column' ? 'column' : 'item'
    setActive({ id: String(event.active.id), kind })
  }

  // An exercise follows the pointer from day to day while it is held, so the gap opens where it will land.
  const onDragOver = useLiveDragOver(board, setBoard)

  const onDragEnd = (event: DragEndEvent) => {
    const kind = active?.kind
    setActive(null)
    if (!event.over) {
      setBoard(serverBoard)
      return
    }
    const next =
      kind === 'column'
        ? moveColumn(board, String(event.active.id), String(event.over.id))
        : moveItem(board, String(event.active.id), String(event.over.id))
    commit(next)
  }

  const toggle = (dayId: string) =>
    setFolded((current) => {
      const next = new Set(current)
      if (!next.delete(dayId)) next.add(dayId)
      return next
    })
  const allFolded = plan.days.length > 0 && plan.days.every((day) => folded.has(day.id))
  const hasWeights = plan.days.some((day) => day.exercises.some((exercise) => exercise.targetWeightKg != null))

  const canAddDay = plan.days.length < MAX_DAYS
  const activeExercise = active?.kind === 'item' ? exercises.get(active.id) : undefined
  const activeDay = active?.kind === 'column' ? days.get(active.id) : undefined

  return (
    <div className="space-y-3" data-training-editor>
      {plan.days.length > 1 ? (
        <div className="flex items-center justify-between gap-3 px-1">
          <p className="text-xs text-text-muted">
            {plan.days.length} gün · {exercises.size} hareket · sürükleyerek sırala
          </p>
          <button
            type="button"
            onClick={() => setFolded(allFolded ? new Set() : new Set(plan.days.map((day) => day.id)))}
            className="inline-flex h-9 shrink-0 items-center rounded-full border border-border px-3 text-xs font-semibold text-text-secondary transition-colors hover:border-primary/60 hover:text-text-primary"
          >
            {allFolded ? 'Tümünü aç' : 'Tümünü daralt'}
          </button>
        </div>
      ) : null}
      <DndContext
        sensors={sensors}
        collisionDetection={columnsAndItems}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setActive(null)
          setBoard(serverBoard)
        }}
      >
        <SortableContext items={board.map((column) => column.id)} strategy={verticalListSortingStrategy}>
          {board.map((column) => {
            const day = days.get(column.id)
            if (!day) {
              return null
            }
            return (
              <DayCard
                key={day.id}
                day={day}
                exercises={column.items.map((id) => exercises.get(id)).filter((item): item is PlanExercise => Boolean(item))}
                folded={folded.has(day.id)}
                onToggle={() => toggle(day.id)}
                isOnlyDay={plan.days.length <= 1}
              />
            )
          })}
        </SortableContext>
        <PlanDragOverlay>
          {activeExercise ? <ExerciseLine exercise={activeExercise} floating /> : null}
          {activeDay ? (
            <div className="rounded-2xl border border-primary bg-surface-elevated px-4 py-3 text-sm font-bold uppercase tracking-wider text-primary shadow-2xl">
              {activeDay.name}
            </div>
          ) : null}
        </PlanDragOverlay>
      </DndContext>

      {hasWeights ? <WeightShortcuts planId={plan.id} /> : null}

      {arrange.isError ? (
        <p role="alert" className="text-xs text-error">
          Sıralama kaydedilemedi: {arrange.error.message}
        </p>
      ) : null}

      {canAddDay ? (
        <button
          type="button"
          disabled={addDay.isPending}
          onClick={() => addDay.mutate({ planId: plan.id, name: nextDayName(plan.days) })}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border-strong text-xs font-semibold uppercase tracking-wide text-text-secondary transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
        >
          <PlusIcon className="h-4 w-4" />
          {nextDayName(plan.days)} ekle
        </button>
      ) : (
        <p className="text-center text-xs text-text-muted">En fazla {MAX_DAYS} gün</p>
      )}
      {addDay.isError ? <p className="text-xs text-error">{addDay.error.message}</p> : null}
    </div>
  )
}

/**
 * Quick revise for a new block: every target weight in the plan at once, rounded to half kilos on the server.
 * Exercises without a weight are left as they are.
 */
function WeightShortcuts({ planId }: { planId: string }) {
  const adjust = useAdjustPlanWeights()
  const options: { label: string; change: { deltaKg?: number; percent?: number } }[] = [
    { label: '−2,5 kg', change: { deltaKg: -2.5 } },
    { label: '+2,5 kg', change: { deltaKg: 2.5 } },
    { label: '+%5', change: { percent: 5 } },
    { label: '−%10 (deload)', change: { percent: -10 } },
  ]
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2">
      <span className="text-xs text-text-muted">Tüm ağırlıklar:</span>
      {options.map((option) => (
        <button
          key={option.label}
          type="button"
          disabled={adjust.isPending}
          onClick={() => adjust.mutate({ planId, ...option.change })}
          className="min-h-9 rounded-full border border-border px-3 text-xs font-semibold text-text-secondary transition-colors hover:border-primary/60 hover:text-text-primary disabled:opacity-40"
        >
          {option.label}
        </button>
      ))}
      {adjust.isError ? <span className="text-xs text-error">{adjust.error.message}</span> : null}
    </div>
  )
}

/** The plan as the server holds it: days in order, exercises in order. */
export function boardOf(plan: TrainingPlan): Board {
  return [...plan.days]
    .sort((a, b) => a.dayOrder - b.dayOrder)
    .map((day) => ({
      id: day.id,
      items: [...day.exercises].sort((a, b) => a.displayOrder - b.displayOrder).map((exercise) => exercise.id),
    }))
}

/** The first "Gün N" (N from 1 to 7) that no day of the plan carries yet. */
function nextDayName(days: PlanDay[]): string {
  const taken = new Set(days.map((day) => day.name))
  for (let number = 1; number <= MAX_DAYS; number += 1) {
    if (!taken.has(`Gün ${number}`)) {
      return `Gün ${number}`
    }
  }
  return `Gün ${days.length + 1}`
}

function DayCard({
  day,
  exercises,
  folded,
  onToggle,
  isOnlyDay,
}: {
  day: PlanDay
  exercises: PlanExercise[]
  folded: boolean
  onToggle: () => void
  isOnlyDay: boolean
}) {
  // A folded or empty day shows no rows, so an exercise dropped on it lands on the day itself (at its end).
  const sortable = useSortable({ id: day.id, data: { kind: 'column', closed: folded || exercises.length === 0 } })
  const rename = useRenamePlanDay()
  const deleteDay = useDeletePlanDay()
  const [renaming, setRenaming] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const style = { transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition }

  const saveName = (value: string) => {
    setRenaming(false)
    const name = value.trim()
    if (name && name !== day.name) {
      rename.mutate({ dayId: day.id, name, note: day.note })
    }
  }

  // A1/A2 beside exercises done back to back (a superset), in the order they are listed.
  const supersets = supersetLabels(exercises)

  return (
    <section
      ref={sortable.setNodeRef}
      style={style}
      className={`rounded-2xl border bg-surface transition-shadow ${sortable.isDragging ? 'border-primary opacity-40' : 'border-border'} ${
        sortable.isOver ? 'ring-1 ring-primary/50' : ''
      }`}
    >
      <header className="flex items-center gap-1 border-b border-border bg-surface-elevated px-2 py-1">
        <DragHandle
          label={`${day.name} gününü taşı`}
          attributes={sortable.attributes}
          listeners={sortable.listeners}
          setActivatorNodeRef={sortable.setActivatorNodeRef}
        />
        {renaming ? (
          <input
            autoFocus
            defaultValue={day.name}
            maxLength={60}
            aria-label="Gün adı"
            onBlur={(event) => saveName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
              if (event.key === 'Escape') setRenaming(false)
            }}
            className={`${inputClasses} h-10 flex-1`}
          />
        ) : (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={!folded}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"
          >
            <span className="truncate text-sm font-bold uppercase tracking-wider text-primary">{day.name}</span>
            <span className="shrink-0 text-xs text-text-muted">{exercises.length} hareket</span>
            <ChevronDownIcon className={`ml-auto h-4 w-4 shrink-0 text-text-muted transition-transform ${folded ? '-rotate-90' : ''}`} />
          </button>
        )}
        <button
          type="button"
          onClick={() => setRenaming(true)}
          aria-label={`${day.name} adını değiştir`}
          className="flex h-11 w-10 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-white/5 hover:text-text-primary"
        >
          <PencilIcon className="h-4 w-4" />
        </button>
        {!isOnlyDay ? (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            aria-label={`${day.name} gününü sil`}
            className="flex h-11 w-10 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-white/5 hover:text-error"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        ) : null}
      </header>

      {folded ? null : (
        <div className="p-2 sm:p-3">
          <SortableContext id={day.id} items={exercises.map((exercise) => exercise.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-1.5">
              {exercises.map((exercise) => (
                <SortableExercise
                  key={`${exercise.id}-${exerciseVersion(exercise)}`}
                  exercise={exercise}
                  superset={supersets.get(exercise.id)}
                />
              ))}
            </ul>
          </SortableContext>
          {exercises.length === 0 ? (
            <p className="px-2 py-3 text-xs text-text-muted">Bu gün boş. Aşağıdan bir hareket ekle ya da başka bir günden sürükle.</p>
          ) : null}
          <QuickAddExercise dayId={day.id} />
        </div>
      )}
      {rename.isError ? <p className="px-4 pb-2 text-xs text-error">{rename.error.message}</p> : null}

      {confirmingDelete ? (
        <ConfirmDialog
          title="Günü Sil"
          confirmLabel="Evet, Sil"
          tone="danger"
          isPending={deleteDay.isPending}
          error={deleteDay.isError ? deleteDay.error.message : null}
          description={`"${day.name}" gününü ve içindeki hareketleri silmek istediğine emin misin? Bu güne girilmiş antrenman kayıtları da silinir.`}
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={() => deleteDay.mutate({ dayId: day.id }, { onSuccess: () => setConfirmingDelete(false) })}
        />
      ) : null}
    </section>
  )
}

function SortableExercise({ exercise, superset }: { exercise: PlanExercise; superset?: string }) {
  const sortable = useSortable({ id: exercise.id, data: { kind: 'item' } })
  const remove = useDeletePlanExercise()
  const [editing, setEditing] = useState(false)
  const [confirmingRemove, setConfirmingRemove] = useState(false)
  const style = { transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition }

  return (
    <li ref={sortable.setNodeRef} style={style} className={sortable.isDragging ? 'opacity-30' : ''}>
      <ExerciseLine
        exercise={exercise}
        superset={superset}
        handle={
          <DragHandle
            label={`${exercise.exercise.name} hareketini taşı`}
            attributes={sortable.attributes}
            listeners={sortable.listeners}
            setActivatorNodeRef={sortable.setActivatorNodeRef}
          />
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => setEditing((current) => !current)}
              aria-expanded={editing}
              aria-label={`${exercise.exercise.name} hareketini düzenle`}
              className={`flex h-11 w-10 items-center justify-center rounded-lg hover:bg-white/5 ${editing ? 'text-primary' : 'text-text-muted hover:text-text-primary'}`}
            >
              <PencilIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmingRemove(true)}
              aria-label={`${exercise.exercise.name} hareketini sil`}
              className="flex h-11 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-white/5 hover:text-error"
            >
              <TrashIcon className="h-4 w-4" />
            </button>
          </>
        }
      />
      {editing ? (
        <div className="mt-1.5">
          <ExerciseForm planExercise={exercise} onDone={() => setEditing(false)} />
        </div>
      ) : null}
      {confirmingRemove ? (
        <ConfirmDialog
          title="Hareketi Sil"
          confirmLabel="Evet, Sil"
          tone="danger"
          isPending={remove.isPending}
          error={remove.isError ? remove.error.message : null}
          description={`"${exercise.exercise.name}" hareketini silmek istediğine emin misin? Bu harekete girilmiş set kayıtları da silinir.`}
          onCancel={() => setConfirmingRemove(false)}
          onConfirm={() => remove.mutate({ planExerciseId: exercise.id }, { onSuccess: () => setConfirmingRemove(false) })}
        />
      ) : null}
    </li>
  )
}

function ExerciseLine({
  exercise,
  superset,
  handle,
  actions,
  floating = false,
}: {
  exercise: PlanExercise
  /** "A1", "A2": the exercise is part of a superset. */
  superset?: string
  handle?: React.ReactNode
  actions?: React.ReactNode
  floating?: boolean
}) {
  const extras = setSystemsSummary(exercise)
  return (
    <div
      className={`flex items-center gap-1 rounded-xl border bg-surface-elevated pr-1 ${
        floating ? 'border-primary shadow-2xl' : 'border-border'
      } ${handle ? '' : 'pl-3'}`}
    >
      {handle}
      <div className="min-w-0 flex-1 py-2">
        <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-text-primary">
          {superset ? (
            <span className="shrink-0 rounded-md bg-primary/15 px-1.5 py-0.5 text-xs font-bold text-primary" title="Süper set">
              {superset}
            </span>
          ) : null}
          <span className="truncate">{exercise.exercise.name}</span>
        </p>
        <p className="truncate text-xs text-text-secondary">{prescriptionOf(exercise)}</p>
        {extras ? <p className="truncate text-xs text-primary/90">{extras}</p> : null}
        {exercise.system ? <p className="truncate text-xs text-primary/90">Sistem: {exercise.system.name}</p> : null}
      </div>
      {actions}
    </div>
  )
}

/**
 * Adding an exercise: its name (the catalogue is suggested), then how many sets, then one row per set with an empty
 * reps box and what kind of set it is (çalışma, ısınma, kası hissetme, tükeniş, backoff). Weight, rest and a note come
 * later from the pencil.
 */
function QuickAddExercise({ dayId }: { dayId: string }) {
  const add = useAddPlanExercise()
  const { data: catalogue } = useExercises()
  const [name, setName] = useState('')
  const [count, setCount] = useState(0)
  const [reps, setReps] = useState<string[]>([])
  const [kinds, setKinds] = useState<SetType[]>([])
  const [drops, setDrops] = useState<(DropDraft | null)[]>([])
  const [error, setError] = useState<string | null>(null)
  const listId = `katalog-${dayId}`

  // Changing the number of sets keeps what was typed for the sets that remain.
  const chooseCount = (next: number) => {
    setCount(next)
    setReps((current) => Array.from({ length: next }, (_, index) => current[index] ?? ''))
    setKinds((current) => Array.from({ length: next }, (_, index) => current[index] ?? 'NORMAL'))
    setDrops((current) => Array.from({ length: next }, (_, index) => current[index] ?? null))
    setError(null)
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    const typed = name.trim()
    if (!typed) {
      setError('Hareket adını yaz.')
      return
    }
    if (count < 1) {
      setError('Önce set sayısını seç.')
      return
    }
    const missing = reps.findIndex((value) => !value.trim())
    if (missing >= 0) {
      setError(`Set ${missing + 1} için tekrar yaz (örn. 8 ya da 8-10).`)
      return
    }
    const missingDrop = kinds.findIndex((kind, index) => kind === 'DROP' && !drops[index]?.reps.trim())
    if (missingDrop >= 0) {
      setError(`Set ${missingDrop + 1} drop set: düşüş tekrarını yaz.`)
      return
    }
    add.mutate(
      {
        dayId,
        input: {
          exerciseName: typed,
          setReps: reps.map((value) => value.trim()),
          setTypes: kinds,
          drops: kinds.map((kind, index) => (kind === 'DROP' && drops[index] ? { ...drops[index]!, reps: drops[index]!.reps.trim() } : null)),
          targetWeightKg: null,
          restSeconds: null,
          note: null,
        },
      },
      {
        onSuccess: () => {
          setName('')
          setCount(0)
          setReps([])
          setKinds([])
          setDrops([])
        },
        onError: (failure) => setError(failure.message),
      },
    )
  }

  return (
    <form onSubmit={submit} noValidate className="mt-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 p-2">
      <div className="grid grid-cols-[minmax(0,1fr)_128px] gap-1.5">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          list={listId}
          maxLength={120}
          placeholder="Hareket ekle…"
          aria-label="Eklenecek hareket"
          className={inputClasses}
        />
        <datalist id={listId}>
          {(catalogue ?? []).map((entry) => (
            <option key={entry.id} value={entry.name} />
          ))}
        </datalist>
        <select
          value={count || ''}
          onChange={(event) => chooseCount(Number(event.target.value))}
          aria-label="Set sayısı"
          className={inputClasses}
        >
          <option value="" disabled>
            Set sayısı
          </option>
          {Array.from({ length: MAX_SETS }, (_, index) => index + 1).map((option) => (
            <option key={option} value={option}>
              {option} set
            </option>
          ))}
        </select>
      </div>

      {count > 0 ? (
        <ol className="mt-2 space-y-1.5" aria-label="Setler">
          {reps.map((value, index) => (
            <li key={index}>
            <div className="grid grid-cols-[44px_minmax(0,1fr)_minmax(0,1.3fr)_auto] items-center gap-1.5">
              <span className="text-xs font-semibold text-text-secondary">Set {index + 1}</span>
              <input
                value={value}
                onChange={(event) => setReps((current) => current.map((rep, at) => (at === index ? event.target.value : rep)))}
                maxLength={16}
                placeholder="Tekrar"
                aria-label={`Set ${index + 1} tekrar`}
                className={inputClasses}
              />
              <select
                value={kinds[index] ?? 'NORMAL'}
                onChange={(event) => {
                  const kind = event.target.value as SetType
                  setKinds((current) => current.map((old, at) => (at === index ? kind : old)))
                  setDrops((current) =>
                    current.map((drop, at) => (at !== index ? drop : kind === 'DROP' ? (drop ?? defaultDrop(reps[index] ?? '')) : null)),
                  )
                }}
                aria-label={`Set ${index + 1} türü`}
                className={inputClasses}
              >
                {SET_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              <SetTypeInfo type={kinds[index]} />
            </div>
            {kinds[index] === 'DROP' && drops[index] ? (
              <div className="pl-[50px]">
                <DropFields
                  setNumber={index + 1}
                  value={drops[index]!}
                  onChange={(next) => setDrops((current) => current.map((drop, at) => (at === index ? next : drop)))}
                />
              </div>
            ) : null}
            </li>
          ))}
        </ol>
      ) : null}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="px-1 text-xs text-text-muted">
          {count > 0 ? 'Her setin tekrarını yaz ve türünü seç; kilo, dinlenme, küme, süper set ve not için ekledikten sonra kaleme bas.' : 'Adını yaz, sonra set sayısını seç.'}
        </p>
        <button
          type="submit"
          disabled={add.isPending || count < 1}
          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-bold uppercase tracking-wide text-canvas hover:bg-primary-hover disabled:opacity-50"
        >
          <PlusIcon className="h-4 w-4" />
          Ekle
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-1 px-1 text-xs text-error">
          {error}
        </p>
      ) : null}
    </form>
  )
}

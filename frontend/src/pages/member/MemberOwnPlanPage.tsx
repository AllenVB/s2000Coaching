import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { useMyExercises } from '@/api/trainingApi'
import { useMyOwnPlans, useOwnPlanEdits } from '@/api/ownPlanApi'
import { Button } from '@/components/ui/Button'
import { Chip, ChipStrip } from '@/components/ui/ChipStrip'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { inputClasses } from '@/components/ui/FormField'
import { ArrowLeftIcon } from '@/components/ui/icons'
import { sharesText } from '@/lib/muscleHeat'
import {
  MAX_DAYS,
  draftOfOwnExercise,
  emptyOwnExercise,
  filterCatalogue,
  ownExerciseInput,
  prescriptionText,
  type OwnExerciseDraft,
} from '@/lib/ownPlan'
import { usePageMeta } from '@/lib/pageMeta'
import { MAX_SETS, MUSCLE_GROUPS, muscleGroupLabel, type Exercise, type MuscleGroup, type PlanDay, type PlanExercise, type TrainingPlan } from '@/types/training'

/** How many matches the exercise list shows at once; typing narrows it. */
const SHOWN = 40

/** One of the member's own programmes: its name, its days (up to seven) and each day's exercises; log a day from here. */
export function MemberOwnPlanPage() {
  const { planId } = useParams<{ planId: string }>()
  const { data: plans, isLoading, isError, error } = useMyOwnPlans()
  const plan = plans?.find((entry) => entry.id === planId)
  usePageMeta({ title: plan?.name ?? 'Programım', noindex: true })

  return (
    <>
      <Link
        to="/uye/kendi-programlarim"
        className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-text-muted hover:text-text-primary"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        Kendi programlarım
      </Link>
      {isLoading ? <div className="h-40 animate-pulse rounded-2xl border border-border bg-surface" /> : null}
      {isError ? <p className="text-xs text-error">Programın yüklenemedi: {error.message}</p> : null}
      {plans && !plan ? (
        <p className="rounded-2xl border border-border bg-surface p-6 text-sm italic text-text-muted">Program bulunamadı; silinmiş olabilir.</p>
      ) : null}
      {plan ? <Editor key={plan.id} plan={plan} /> : null}
    </>
  )
}

type Form = { dayId: string; exercise: PlanExercise | null }

function Editor({ plan }: { plan: TrainingPlan }) {
  const edits = useOwnPlanEdits(plan.id)
  const navigate = useNavigate()
  const [name, setName] = useState(plan.name)
  const [form, setForm] = useState<Form | null>(null)
  const [confirming, setConfirming] = useState<'plan' | { dayId: string; name: string } | null>(null)
  const days = [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder)
  const error = edits.rename.error ?? edits.addDay.error ?? edits.deleteDay.error ?? edits.renameDay.error ?? edits.remove.error

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1 basis-0">
          <label htmlFor="program-adi" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Programın adı
          </label>
          <input id="program-adi" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} className={inputClasses} />
        </div>
        {name.trim() && name.trim() !== plan.name ? (
          <Button variant="secondary" disabled={edits.rename.isPending} onClick={() => edits.rename.mutate(name.trim())}>
            Kaydet
          </Button>
        ) : null}
      </div>

      {days.map((day, index) => (
        <DayCard
          key={day.id}
          day={day}
          index={index}
          canDelete={days.length > 1}
          edits={edits}
          form={form?.dayId === day.id ? form : null}
          onForm={setForm}
          onDelete={() => setConfirming({ dayId: day.id, name: day.name })}
        />
      ))}

      {error ? <p className="text-xs text-error">{error.message}</p> : null}
      {days.length < MAX_DAYS ? (
        <Button variant="secondary" disabled={edits.addDay.isPending} onClick={() => edits.addDay.mutate(`Gün ${days.length + 1}`)}>
          Gün ekle
        </Button>
      ) : (
        <p className="text-xs text-text-muted">Bir programda en fazla {MAX_DAYS} gün olabilir.</p>
      )}

      <p className="text-xs text-text-muted">Koçun bu programı görebilir ama değiştiremez.</p>
      <Button variant="danger" size="sm" onClick={() => setConfirming('plan')}>
        Programı sil
      </Button>

      {confirming === 'plan' ? (
        <ConfirmDialog
          title="Program silinsin mi?"
          confirmLabel="Evet, sil"
          tone="danger"
          isPending={edits.remove.isPending}
          description={`"${plan.name}" ve bu programla kaydettiğin antrenmanlar silinir. Geri alınamaz.`}
          onCancel={() => setConfirming(null)}
          onConfirm={() => edits.remove.mutate(undefined, { onSuccess: () => navigate('/uye/kendi-programlarim', { replace: true }) })}
        />
      ) : confirming ? (
        <ConfirmDialog
          title="Gün silinsin mi?"
          confirmLabel="Evet, sil"
          tone="danger"
          isPending={edits.deleteDay.isPending}
          description={`"${confirming.name}" ve bu günle kaydettiğin antrenmanlar silinir.`}
          onCancel={() => setConfirming(null)}
          onConfirm={() => edits.deleteDay.mutate(confirming.dayId, { onSuccess: () => setConfirming(null) })}
        />
      ) : null}
    </div>
  )
}

function DayCard({
  day,
  index,
  canDelete,
  edits,
  form,
  onForm,
  onDelete,
}: {
  day: PlanDay
  index: number
  canDelete: boolean
  edits: ReturnType<typeof useOwnPlanEdits>
  form: Form | null
  onForm: (form: Form | null) => void
  onDelete: () => void
}) {
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState(day.name)
  const exercises = [...day.exercises].sort((a, b) => a.displayOrder - b.displayOrder)

  const rename = () => {
    if (name.trim()) edits.renameDay.mutate({ dayId: day.id, name: name.trim() }, { onSuccess: () => setRenaming(false) })
  }

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-7 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-high text-xs font-black text-text-primary">{index + 1}</span>
        {renaming ? (
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && rename()}
            autoFocus
            maxLength={120}
            aria-label="Günün adı"
            className={`${inputClasses} min-w-0 flex-1 basis-0`}
          />
        ) : (
          <h2 className="min-w-0 flex-1 basis-0 truncate text-base font-extrabold text-text-primary">{day.name}</h2>
        )}
        {renaming ? (
          <>
            <button type="button" onClick={rename} className="min-h-10 px-1 text-xs font-bold text-primary">
              Kaydet
            </button>
            <button type="button" onClick={() => setRenaming(false)} className="min-h-10 px-1 text-xs font-bold text-text-muted">
              Vazgeç
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setRenaming(true)} className="min-h-10 px-1 text-xs font-bold text-primary">
            Adı
          </button>
        )}
      </div>

      {exercises.length === 0 ? <p className="text-xs text-text-muted">Bu güne henüz hareket eklemedin.</p> : null}
      <ul className="space-y-2">
        {exercises.map((exercise) => (
          <li key={exercise.id}>
            <button
              type="button"
              aria-label={`${exercise.exercise.name} hareketini düzenle`}
              onClick={() => onForm({ dayId: day.id, exercise })}
              className="w-full rounded-xl bg-surface-elevated px-4 py-3 text-left transition-colors hover:bg-surface-high"
            >
              <span className="block text-sm font-bold text-text-primary">{exercise.exercise.name}</span>
              <span className="block text-xs text-text-secondary">{prescriptionText(exercise)}</span>
            </button>
          </li>
        ))}
      </ul>

      {form ? (
        <ExerciseForm
          key={form.exercise?.id ?? 'new'}
          dayId={day.id}
          exercise={form.exercise}
          edits={edits}
          onDone={() => onForm(null)}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {exercises.length > 0 ? (
            <Link
              to={`/uye/planlarim?sekme=antrenman&gorunum=gir&gun=${day.id}`}
              className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold uppercase tracking-wide text-canvas hover:bg-primary-hover"
            >
              Antrenmanı gir
            </Link>
          ) : null}
          <Button variant="secondary" onClick={() => onForm({ dayId: day.id, exercise: null })}>
            Hareket ekle
          </Button>
        </div>
      )}
      {canDelete && !form ? (
        <button type="button" onClick={onDelete} aria-label={`${day.name} gününü sil`} className="ml-auto block min-h-10 text-xs font-bold uppercase tracking-wide text-text-muted hover:text-error">
          Günü sil
        </button>
      ) : null}
    </section>
  )
}

/** "Göğüs %60 · Ön omuz %20 · Triceps %20" as the muscle map will count it; the group when there is no split. */
function musclesText(exercise: Exercise): string {
  return sharesText(exercise.effectiveMuscleShares) || muscleGroupLabel(exercise.muscleGroup)
}

/** One exercise of the programme: picked from the coach's catalogue, with sets, reps, rest and a note. */
function ExerciseForm({
  dayId,
  exercise,
  edits,
  onDone,
}: {
  dayId: string
  exercise: PlanExercise | null
  edits: ReturnType<typeof useOwnPlanEdits>
  onDone: () => void
}) {
  const catalogue = useMyExercises()
  const [draft, setDraft] = useState<OwnExerciseDraft>(() => (exercise ? draftOfOwnExercise(exercise) : emptyOwnExercise()))
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<MuscleGroup | null>(null)
  const [picking, setPicking] = useState(draft.exerciseId === null)
  const [error, setError] = useState<string | null>(null)
  const chosen = catalogue.data?.find((entry) => entry.id === draft.exerciseId) ?? exercise?.exercise
  const matches = useMemo(() => filterCatalogue(catalogue.data ?? [], query, group), [catalogue.data, query, group])
  const saving = edits.addExercise.isPending || edits.updateExercise.isPending
  const serverError = edits.addExercise.error ?? edits.updateExercise.error ?? edits.deleteExercise.error

  const save = () => {
    const result = ownExerciseInput(draft)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setError(null)
    if (exercise) edits.updateExercise.mutate({ id: exercise.id, input: result.input }, { onSuccess: onDone })
    else edits.addExercise.mutate({ dayId, input: result.input }, { onSuccess: onDone })
  }

  return (
    <div className="space-y-4 rounded-xl border border-border-strong bg-surface-elevated p-4" role="group" aria-label={exercise ? 'Hareketi düzenle' : 'Hareket ekle'}>
      <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">Hareket</h3>
      {chosen && !picking ? (
        <div>
          <p className="font-extrabold text-text-primary">{chosen.name}</p>
          <p className="text-xs text-text-secondary">{musclesText(chosen)}</p>
          <button type="button" onClick={() => setPicking(true)} className="mt-1 min-h-10 text-xs font-bold text-primary">
            Başka hareket seç
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ara: squat, bench, barfiks"
            aria-label="Hareket ara"
            autoCorrect="off"
            className={inputClasses}
          />
          <ChipStrip label="Kas grubu">
            <Chip selected={group === null} onClick={() => setGroup(null)}>
              Hepsi
            </Chip>
            {MUSCLE_GROUPS.map((entry) => (
              <Chip key={entry.value} selected={group === entry.value} onClick={() => setGroup(entry.value)}>
                {entry.label}
              </Chip>
            ))}
          </ChipStrip>
          {catalogue.isLoading ? <div className="h-16 animate-pulse rounded-xl bg-surface-high" /> : null}
          {catalogue.isError ? <p className="text-xs text-error">{catalogue.error.message}</p> : null}
          {catalogue.data && matches.length === 0 ? (
            <p className="text-xs text-text-muted">Bu adla bir hareket yok. Listede olmayan bir hareket için koçuna yaz.</p>
          ) : null}
          <ul className="max-h-72 space-y-1.5 overflow-y-auto">
            {matches.slice(0, SHOWN).map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  aria-pressed={option.id === draft.exerciseId}
                  onClick={() => {
                    setDraft({ ...draft, exerciseId: option.id })
                    setPicking(false)
                    setError(null)
                  }}
                  className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                    option.id === draft.exerciseId ? 'border-primary bg-primary/12' : 'border-border bg-surface hover:border-primary/50'
                  }`}
                >
                  <span className="block text-sm font-bold text-text-primary">{option.name}</span>
                  <span className="block text-xs text-text-secondary">{musclesText(option)}</span>
                </button>
              </li>
            ))}
          </ul>
          {matches.length > SHOWN ? <p className="text-xs text-text-muted">{matches.length - SHOWN} hareket daha var; aramayı daralt.</p> : null}
        </div>
      )}

      <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">Setler</h3>
      <div className="flex items-end gap-3">
        <div className="flex h-12 shrink-0 items-center rounded-full border border-border-strong px-1">
          <button
            type="button"
            aria-label="Bir set azalt"
            onClick={() => setDraft({ ...draft, sets: Math.max(1, draft.sets - 1) })}
            className="h-10 w-10 text-xl font-bold text-primary"
          >
            −
          </button>
          <span className="min-w-12 text-center text-sm font-extrabold text-text-primary" aria-label={`${draft.sets} set`}>
            {draft.sets} set
          </span>
          <button
            type="button"
            aria-label="Bir set ekle"
            onClick={() => setDraft({ ...draft, sets: Math.min(MAX_SETS, draft.sets + 1) })}
            className="h-10 w-10 text-xl font-bold text-primary"
          >
            +
          </button>
        </div>
        <div className="min-w-0 flex-1 basis-0">
          <label htmlFor="hareket-tekrar" className="mb-1 block text-xs font-semibold text-text-secondary">
            Tekrar
          </label>
          <input
            id="hareket-tekrar"
            value={draft.reps}
            onChange={(event) => setDraft({ ...draft, reps: event.target.value })}
            placeholder="10 ya da 8-12"
            maxLength={7}
            className={inputClasses}
          />
        </div>
      </div>
      <div>
        <label htmlFor="hareket-dinlenme" className="mb-1 block text-xs font-semibold text-text-secondary">
          Dinlenme (sn)
        </label>
        <input
          id="hareket-dinlenme"
          inputMode="numeric"
          value={draft.rest}
          onChange={(event) => setDraft({ ...draft, rest: event.target.value.replace(/\D/g, '') })}
          placeholder="90"
          maxLength={3}
          className={inputClasses}
        />
      </div>
      <div>
        <label htmlFor="hareket-not" className="mb-1 block text-xs font-semibold text-text-secondary">
          Not (isteğe bağlı)
        </label>
        <textarea
          id="hareket-not"
          value={draft.note}
          onChange={(event) => setDraft({ ...draft, note: event.target.value })}
          placeholder="örn. yavaş indir"
          maxLength={2000}
          rows={2}
          className={inputClasses}
        />
      </div>

      {error ? <p className="text-xs text-error">{error}</p> : null}
      {serverError ? <p className="text-xs text-error">{serverError.message}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button disabled={saving} onClick={save}>
          {exercise ? 'Kaydet' : 'Hareketi ekle'}
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Vazgeç
        </Button>
        {exercise ? (
          <Button variant="danger" size="sm" disabled={edits.deleteExercise.isPending} onClick={() => edits.deleteExercise.mutate(exercise.id, { onSuccess: onDone })}>
            Hareketi çıkar
          </Button>
        ) : null}
      </div>
    </div>
  )
}

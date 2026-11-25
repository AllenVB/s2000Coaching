import { useEffect, useState } from 'react'

import { usePlanHistory, usePlanSnapshot, useRestorePlanSnapshot, type PlanKind } from '@/api/planHistoryApi'
import { Button } from '@/components/ui/Button'
import { formatDate } from '@/lib/date'
import { describeSession, type CardioPlan } from '@/types/cardio'
import { DAY_TYPES, mealsOfDay, targetsOf, type NutritionPlan } from '@/types/nutrition'
import { prescriptionOf, type TrainingPlan } from '@/types/training'

/**
 * "Geçmiş": the days this plan was changed, newest first, and the plan as it stood at the end of the chosen one —
 * read only, for answering "what was I giving her last month?". "Geri yükle" brings the chosen day back as a new plan
 * beside the current one; the active plan does not change.
 */
export function PlanHistoryDialog({ planId, kind, onClose }: { planId: string; kind: PlanKind; onClose: () => void }) {
  const history = usePlanHistory(planId)
  const [chosen, setChosen] = useState<string | null>(null)
  const entries = history.data ?? []
  const selected = chosen ?? entries[0]?.id ?? null
  const snapshot = usePlanSnapshot(selected)
  const restore = useRestorePlanSnapshot()

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="safe-top safe-bottom safe-x fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm backdrop-in sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label="Plan geçmişi" className="sheet-up flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-t-3xl border border-border bg-surface sm:rounded-3xl">
        <div className="flex items-center justify-between gap-3 border-b border-border p-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-text-primary">Plan geçmişi</p>
            <p className="text-xs text-text-muted">Değiştiği her günün sonundaki hâli</p>
          </div>
          <button type="button" onClick={onClose} className="flex h-10 items-center rounded-lg border border-border px-3.5 text-xs font-semibold uppercase tracking-wide text-text-secondary">
            Kapat
          </button>
        </div>

        {history.isLoading ? <p className="p-4 text-xs text-text-muted">Yükleniyor…</p> : null}
        {history.isError ? <p className="p-4 text-xs text-error">Yüklenemedi: {history.error.message}</p> : null}
        {history.data && entries.length === 0 ? (
          <p className="p-4 text-sm text-text-muted">
            Henüz kayıt yok. Bu plan bundan sonra her değiştiğinde o günün hâli burada saklanır.
          </p>
        ) : null}

        {entries.length > 0 ? (
          <>
            <div className="-mx-1 flex gap-1.5 overflow-x-auto border-b border-border px-4 py-3">
              {entries.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    setChosen(entry.id)
                    restore.reset()
                  }}
                  aria-pressed={entry.id === selected}
                  className={`min-h-9 shrink-0 rounded-full px-3 text-xs font-semibold transition-colors ${
                    entry.id === selected ? 'bg-primary text-canvas' : 'border border-border text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {formatDate(entry.takenOn)}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {snapshot.isLoading ? <p className="text-xs text-text-muted">Yükleniyor…</p> : null}
              {snapshot.data ? (
                <>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-text-primary">{snapshot.data.name}</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={restore.isPending || restore.isSuccess}
                      onClick={() => restore.mutate(snapshot.data.id)}
                    >
                      {restore.isPending ? 'Geri yükleniyor…' : 'Bu hâlini geri yükle'}
                    </Button>
                  </div>
                  {restore.isSuccess ? (
                    <p role="status" className="mb-3 rounded-xl border border-success/40 bg-success/10 p-3 text-xs text-text-primary">
                      "{restore.data.name}" adıyla yeni plan olarak eklendi. Öğrencinin gördüğü plan değişmedi; istersen yeni
                      planı seçip "Aktif yap"a bas.
                    </p>
                  ) : null}
                  {restore.isError ? <p className="mb-3 text-xs text-error">Geri yüklenemedi: {restore.error.message}</p> : null}
                  {kind === 'TRAINING' ? <TrainingView plan={snapshot.data.content as TrainingPlan} /> : null}
                  {kind === 'NUTRITION' ? <NutritionView plan={snapshot.data.content as NutritionPlan} /> : null}
                  {kind === 'CARDIO' ? <CardioView plan={snapshot.data.content as CardioPlan} /> : null}
                </>
              ) : null}
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}

function TrainingView({ plan }: { plan: TrainingPlan }) {
  const days = [...(plan.days ?? [])].sort((a, b) => a.dayOrder - b.dayOrder)
  return (
    <div className="space-y-3">
      {days.map((day) => (
        <section key={day.id} className="rounded-xl border border-border p-3">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">{day.name}</p>
          <ul className="mt-2 space-y-1">
            {[...day.exercises]
              .sort((a, b) => a.displayOrder - b.displayOrder)
              .map((exercise) => (
                <li key={exercise.id} className="flex justify-between gap-3 text-sm">
                  <span className="text-text-primary">{exercise.exercise.name}</span>
                  <span className="shrink-0 text-text-secondary">{prescriptionOf(exercise)}</span>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function NutritionView({ plan }: { plan: NutritionPlan }) {
  return (
    <div className="space-y-4">
      {DAY_TYPES.map(({ value, label }) => {
        const blocks = mealsOfDay(plan, value).sort((a, b) => a.displayOrder - b.displayOrder)
        if (blocks.length === 0) return null
        const targets = targetsOf(plan, value)
        return (
          <section key={value}>
            <p className="text-xs font-bold uppercase tracking-wider text-primary">
              {label}
              {targets.calories != null ? ` · ${targets.calories} kcal` : ''}
            </p>
            {blocks.map((block) => (
              <div key={block.id} className="mt-2 rounded-xl border border-border p-3">
                <p className="text-sm font-semibold text-text-primary">{block.name}</p>
                <ul className="mt-1 space-y-0.5">
                  {[...block.items]
                    .sort((a, b) => a.displayOrder - b.displayOrder)
                    .map((item) => (
                      <li key={item.id} className="flex justify-between gap-3 text-xs">
                        <span className="text-text-secondary">{item.name}</span>
                        <span className="shrink-0 text-text-muted">{item.amount ?? ''}</span>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}

function CardioView({ plan }: { plan: CardioPlan }) {
  return (
    <ul className="space-y-2">
      {(plan.sessions ?? []).map((session, index) => (
        <li key={session.id ?? index} className="rounded-xl border border-border p-3 text-sm">
          <span className="font-semibold text-text-primary">{session.dayLabel ? `${session.dayLabel} · ` : ''}{session.activity}</span>
          <span className="block text-xs text-text-secondary">{describeSession(session)}</span>
        </li>
      ))}
    </ul>
  )
}

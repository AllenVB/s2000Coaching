import { useState } from 'react'

import { useDeleteTrainingSystem, useSaveTrainingSystem, useTrainingSystems } from '@/api/trainingSystemsApi'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Field, inputClasses } from '@/components/ui/FormField'
import { PlusIcon, TrashIcon } from '@/components/ui/icons'
import { useSignOutOn401 } from '@/hooks/useAdminSession'
import { MAX_SYSTEM_STEPS, type TrainingSystem } from '@/types/trainingSystem'

/**
 * "Sistemler": the library of training systems (6'lı set, piramit, A-B-A ...). Each has a principle and its steps; when
 * writing a plan exercise the coach picks one, and the student sees how to do the exercise beneath it.
 */
export function TrainingSystemsPage() {
  const { data: systems, isLoading, isError, error } = useTrainingSystems()
  useSignOutOn401(error)
  const remove = useDeleteTrainingSystem()
  const [editing, setEditing] = useState<TrainingSystem | 'new' | null>(null)
  const [deleting, setDeleting] = useState<TrainingSystem | null>(null)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-text-secondary">
          Hareketi plana yazarken bir sistem seç; öğrenci hareketin altında nasıl yapılacağını adım adım görür.
        </p>
        <Button type="button" onClick={() => setEditing('new')}>
          <PlusIcon className="mr-1.5 h-4 w-4" />
          Yeni Sistem
        </Button>
      </div>

      {editing ? <SystemForm key={editing === 'new' ? 'new' : editing.id} system={editing === 'new' ? null : editing} onDone={() => setEditing(null)} /> : null}

      {isLoading ? (
        <div className="h-32 animate-pulse rounded-2xl border border-border bg-surface" />
      ) : isError ? (
        <p className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">Sistemler yüklenemedi: {error.message}</p>
      ) : (
        <ul className="space-y-3">
          {(systems ?? []).map((system) => (
            <li key={system.id} className="rounded-2xl border border-border bg-surface p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold text-text-primary">{system.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-text-secondary">{system.principle}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" onClick={() => setEditing(system)} className="min-h-10 rounded-lg px-3 text-xs font-semibold uppercase tracking-wide text-text-secondary hover:text-primary">
                    Düzenle
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(system)}
                    aria-label={`${system.name} sistemini sil`}
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:text-error"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-text-primary">
                {system.steps.map((step, index) => (
                  <li key={index}>{step}</li>
                ))}
              </ol>
            </li>
          ))}
          {systems?.length === 0 ? <li className="text-sm italic text-text-muted">Henüz sistem yok. "Yeni Sistem" ile ekle.</li> : null}
        </ul>
      )}

      {deleting ? (
        <ConfirmDialog
          title="Sistemi Sil"
          confirmLabel="Evet, Sil"
          tone="danger"
          isPending={remove.isPending}
          error={remove.isError ? remove.error.message : null}
          description={`"${deleting.name}" silinir; kullanan hareketlerde sistem boş kalır, hareketler silinmez.`}
          onCancel={() => {
            remove.reset()
            setDeleting(null)
          }}
          onConfirm={() => remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
        />
      ) : null}
    </div>
  )
}

function SystemForm({ system, onDone }: { system: TrainingSystem | null; onDone: () => void }) {
  const save = useSaveTrainingSystem()
  const [name, setName] = useState(system?.name ?? '')
  const [principle, setPrinciple] = useState(system?.principle ?? '')
  const [steps, setSteps] = useState<string[]>(system?.steps.length ? system.steps : [''])
  const [error, setError] = useState<string | null>(null)

  const setStep = (index: number, value: string) => setSteps((current) => current.map((step, at) => (at === index ? value : step)))

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const kept = steps.map((step) => step.trim()).filter(Boolean)
    if (name.trim() === '') return setError('Sistemin adını yaz.')
    if (principle.trim() === '') return setError('Sistemin ilkesini birkaç cümleyle yaz.')
    if (kept.length === 0) return setError('En az bir adım yaz.')
    setError(null)
    save.mutate(
      { id: system?.id, input: { name: name.trim(), principle: principle.trim(), steps: kept } },
      { onSuccess: onDone, onError: (failure) => setError(failure.message) },
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-primary/40 bg-surface p-6">
      <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">{system ? 'Sistemi Düzenle' : 'Yeni Sistem'}</h2>
      <Field label="Ad *">
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Örn: 6'lı Set (Giant)" className={inputClasses} />
      </Field>
      <Field label="İlke *">
        <textarea value={principle} onChange={(event) => setPrinciple(event.target.value)} maxLength={1000} rows={3} placeholder="Sistem ne işe yarar, nasıl çalışır?" className={inputClasses} />
      </Field>
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-muted">Adımlar *</p>
        <ul className="space-y-2">
          {steps.map((step, index) => (
            <li key={index} className="flex items-center gap-2">
              <span className="w-6 shrink-0 text-center text-xs font-bold text-text-muted">{index + 1}</span>
              <input value={step} onChange={(event) => setStep(index, event.target.value)} maxLength={200} aria-label={`${index + 1}. adım`} placeholder="Örn: Negatif: 6 tekrar, yavaş indir" className={inputClasses} />
              <button
                type="button"
                onClick={() => setSteps((current) => (current.length > 1 ? current.filter((_step, at) => at !== index) : ['']))}
                aria-label={`${index + 1}. adımı sil`}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-text-muted hover:text-error"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        {steps.length < MAX_SYSTEM_STEPS ? (
          <button type="button" onClick={() => setSteps((current) => [...current, ''])} className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-dashed border-border-strong px-3 text-xs font-semibold uppercase tracking-wide text-text-secondary hover:border-primary hover:text-primary">
            <PlusIcon className="h-3.5 w-3.5" />
            Adım ekle
          </button>
        ) : (
          <p className="mt-2 text-xs text-text-muted">En fazla {MAX_SYSTEM_STEPS} adım</p>
        )}
      </div>
      {error ? <p className="text-xs text-error">{error}</p> : null}
      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Kaydediliyor…' : 'Kaydet'}
        </Button>
        <Button type="button" variant="secondary" onClick={onDone}>
          Vazgeç
        </Button>
      </div>
    </form>
  )
}

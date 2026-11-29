import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useEffect, useMemo, useState } from 'react'

import { useSaveCardioPlan } from '@/api/cardioApi'
import { DragHandle } from '@/components/plans/DragParts'
import { usePlanSensors } from '@/components/plans/dnd'
import { Button } from '@/components/ui/Button'
import { inputClasses, textareaClasses } from '@/components/ui/FormField'
import { PlusIcon, TrashIcon } from '@/components/ui/icons'
import {
  ACTIVITY_SUGGESTIONS,
  DAY_SUGGESTIONS,
  INTENSITY_LABELS,
  MAX_CARDIO_SESSIONS,
  type CardioIntensity,
  type CardioPlan,
  type CardioSession,
} from '@/types/cardio'

interface DraftSession extends CardioSession {
  /** A key that stays the same while the row is edited or moved, also for rows not saved yet. */
  key: string
}

interface Draft {
  name: string
  note: string
  sessions: DraftSession[]
}

let nextKey = 0
const freshKey = () => `yeni-${(nextKey += 1)}`

function draftOf(plan: CardioPlan): Draft {
  return {
    name: plan.name,
    note: plan.note ?? '',
    sessions: plan.sessions.map((session) => ({ ...session, key: session.id ?? freshKey() })),
  }
}

/**
 * A cardio plan as a short list of sessions (when, what, how long, how hard), written and rearranged here and saved
 * together: change anything, drag the rows into the order you want, then "Kaydet". "Vazgeç" goes back to what is saved.
 */
export function CardioPlanEditor({ plan }: { plan: CardioPlan }) {
  const save = useSaveCardioPlan()
  const sensors = usePlanSensors()
  const saved = useMemo(() => draftOf(plan), [plan])
  const [draft, setDraft] = useState<Draft>(saved)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setDraft(saved)
  }, [saved])

  const dirty = JSON.stringify(payloadOf(draft)) !== JSON.stringify(payloadOf(saved))

  const update = (key: string, change: Partial<CardioSession>) =>
    setDraft((current) => ({
      ...current,
      sessions: current.sessions.map((session) => (session.key === key ? { ...session, ...change } : session)),
    }))

  const add = () =>
    setDraft((current) =>
      current.sessions.length >= MAX_CARDIO_SESSIONS
        ? current
        : {
            ...current,
            sessions: [
              ...current.sessions,
              { key: freshKey(), id: null, dayLabel: null, activity: '', durationMinutes: 30, intensity: 'ORTA', target: null, note: null },
            ],
          },
    )

  const remove = (key: string) =>
    setDraft((current) => ({ ...current, sessions: current.sessions.filter((session) => session.key !== key) }))

  const onDragEnd = (event: DragEndEvent) => {
    if (!event.over || event.active.id === event.over.id) {
      return
    }
    setDraft((current) => {
      const from = current.sessions.findIndex((session) => session.key === event.active.id)
      const to = current.sessions.findIndex((session) => session.key === event.over?.id)
      return from < 0 || to < 0 ? current : { ...current, sessions: arrayMove(current.sessions, from, to) }
    })
  }

  const submit = () => {
    setError(null)
    if (!draft.name.trim()) {
      setError('Plana bir ad ver.')
      return
    }
    const missing = draft.sessions.findIndex((session) => !session.activity.trim())
    if (missing >= 0) {
      setError(`${missing + 1}. seansın ne olduğunu yaz (örn. Yürüyüş).`)
      return
    }
    const badMinutes = draft.sessions.findIndex(
      (session) => session.durationMinutes !== null && !(session.durationMinutes >= 1 && session.durationMinutes <= 600),
    )
    if (badMinutes >= 0) {
      setError(`${badMinutes + 1}. seansın süresi 1 ile 600 dakika arasında olmalı.`)
      return
    }
    save.mutate(
      { planId: plan.id, name: draft.name.trim(), note: draft.note.trim() || null, sessions: payloadOf(draft).sessions },
      { onError: (failure) => setError(failure.message) },
    )
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:items-start">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-text-secondary">Plan adı</span>
          <input
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            maxLength={120}
            className={inputClasses}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-text-secondary">Genel not (üye görür)</span>
          {/* A note is often a sentence or two: it wraps instead of running out of a one-line box. */}
          <textarea
            value={draft.note}
            onChange={(event) => setDraft({ ...draft, note: event.target.value })}
            maxLength={2000}
            rows={2}
            placeholder="Örn. Ağırlıktan sonra ya da ayrı bir saatte"
            className={`${textareaClasses} !min-h-11 resize-y [field-sizing:content]`}
          />
        </label>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={draft.sessions.map((session) => session.key)} strategy={verticalListSortingStrategy}>
          <ol className="space-y-2">
            {draft.sessions.map((session, index) => (
              <SessionRow
                key={session.key}
                index={index}
                session={session}
                onChange={(change) => update(session.key, change)}
                onRemove={() => remove(session.key)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      {draft.sessions.length === 0 ? <p className="text-sm text-text-muted">Henüz seans yok. Aşağıdan ekle.</p> : null}

      {draft.sessions.length < MAX_CARDIO_SESSIONS ? (
        <button
          type="button"
          onClick={add}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border-strong text-xs font-semibold uppercase tracking-wide text-text-secondary transition-colors hover:border-primary hover:text-primary"
        >
          <PlusIcon className="h-4 w-4" />
          Seans ekle
        </button>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs text-error">
          {error}
        </p>
      ) : null}

      <div
        className={`sticky bottom-[calc(5rem+var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))] z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2 lg:bottom-4 ${
          dirty ? 'border-primary/50 bg-surface-elevated shadow-xl' : 'border-border bg-surface'
        }`}
      >
        <span className="text-xs text-text-secondary">{dirty ? 'Kaydedilmemiş değişiklik var.' : save.isSuccess ? 'Kaydedildi ✓' : 'Değişiklik yok.'}</span>
        <span className="flex gap-2">
          {dirty ? (
            <Button type="button" size="sm" variant="secondary" onClick={() => setDraft(saved)} disabled={save.isPending}>
              Vazgeç
            </Button>
          ) : null}
          <Button type="button" size="sm" onClick={submit} disabled={!dirty || save.isPending}>
            {save.isPending ? 'Kaydediliyor…' : 'Kaydet'}
          </Button>
        </span>
      </div>
    </div>
  )
}

/** The draft as the server wants it: no editor keys, blanks as null. */
function payloadOf(draft: Draft): { name: string; note: string; sessions: CardioSession[] } {
  return {
    name: draft.name,
    note: draft.note,
    sessions: draft.sessions.map((session) => ({
      id: session.id,
      dayLabel: session.dayLabel?.trim() || null,
      activity: session.activity.trim(),
      durationMinutes: session.durationMinutes,
      intensity: session.intensity,
      target: session.target?.trim() || null,
      note: session.note?.trim() || null,
    })),
  }
}

function SessionRow({
  index,
  session,
  onChange,
  onRemove,
}: {
  index: number
  session: DraftSession
  onChange: (change: Partial<CardioSession>) => void
  onRemove: () => void
}) {
  const sortable = useSortable({ id: session.key, data: { kind: 'item' } })
  const style = { transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition }
  const label = session.activity.trim() || `${index + 1}. seans`

  return (
    <li
      ref={sortable.setNodeRef}
      style={style}
      className={`rounded-2xl border bg-surface p-2 ${sortable.isDragging ? 'border-primary shadow-2xl' : 'border-border'}`}
    >
      <div className="flex items-start gap-1">
        <DragHandle
          label={`${label} seansını taşı`}
          attributes={sortable.attributes}
          listeners={sortable.listeners}
          setActivatorNodeRef={sortable.setActivatorNodeRef}
        />
        {/* On a phone the row is narrow: the day and the activity get a line each and minutes share one with the
            intensity, so "Eğimli yürüyüş" or "Cumartesi" is never cut off. */}
        <div className="grid min-w-0 flex-1 grid-cols-2 gap-1.5 sm:grid-cols-[130px_minmax(0,1fr)_90px_110px]">
          <input
            value={session.dayLabel ?? ''}
            onChange={(event) => onChange({ dayLabel: event.target.value })}
            list="kardiyo-gunler"
            maxLength={40}
            placeholder="Gün"
            aria-label={`${index + 1}. seans günü`}
            className={`${inputClasses} col-span-2 sm:col-span-1`}
          />
          <input
            value={session.activity}
            onChange={(event) => onChange({ activity: event.target.value })}
            list="kardiyo-aktiviteler"
            maxLength={80}
            placeholder="Ne? (örn. Yürüyüş)"
            aria-label={`${index + 1}. seans aktivitesi`}
            className={`${inputClasses} col-span-2 sm:col-span-1`}
          />
          <input
            value={session.durationMinutes ?? ''}
            onChange={(event) => {
              const value = event.target.value.replace(/\D/g, '')
              onChange({ durationMinutes: value === '' ? null : Number(value) })
            }}
            inputMode="numeric"
            maxLength={3}
            placeholder="dk"
            aria-label={`${index + 1}. seans süresi (dakika)`}
            className={inputClasses}
          />
          <select
            value={session.intensity ?? ''}
            onChange={(event) => onChange({ intensity: (event.target.value || null) as CardioIntensity | null })}
            aria-label={`${index + 1}. seans yoğunluğu`}
            className={inputClasses}
          >
            <option value="">Yoğunluk</option>
            {(Object.keys(INTENSITY_LABELS) as CardioIntensity[]).map((value) => (
              <option key={value} value={value}>
                {INTENSITY_LABELS[value]}
              </option>
            ))}
          </select>
          <input
            value={session.target ?? ''}
            onChange={(event) => onChange({ target: event.target.value })}
            maxLength={120}
            placeholder="Hedef (örn. nabız 120-140)"
            aria-label={`${index + 1}. seans hedefi`}
            className={`${inputClasses} col-span-2`}
          />
          <input
            value={session.note ?? ''}
            onChange={(event) => onChange({ note: event.target.value })}
            maxLength={1000}
            placeholder="Not"
            aria-label={`${index + 1}. seans notu`}
            className={`${inputClasses} col-span-2`}
          />
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`${label} seansını sil`}
          className="flex h-11 w-10 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-white/5 hover:text-error"
        >
          <TrashIcon className="h-4 w-4" />
        </button>
      </div>
      <datalist id="kardiyo-gunler">
        {DAY_SUGGESTIONS.map((day) => (
          <option key={day} value={day} />
        ))}
      </datalist>
      <datalist id="kardiyo-aktiviteler">
        {ACTIVITY_SUGGESTIONS.map((activity) => (
          <option key={activity} value={activity} />
        ))}
      </datalist>
    </li>
  )
}


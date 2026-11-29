import { useEffect, useMemo, useState, type ReactNode } from 'react'

import { useMembers } from '@/api/adminMembersApi'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { inputClasses } from '@/components/ui/FormField'
import { DownloadIcon, PencilIcon, PlusIcon, TrashIcon, UsersIcon } from '@/components/ui/icons'
import { formatMemberNumber } from '@/types/member'
import type { PlanKind } from '@/api/planHistoryApi'
import { NotifyStudentDialog } from '@/components/plans/NotifyStudentDialog'
import { PlanHistoryDialog } from '@/components/plans/PlanHistoryDialog'

/** What every kind of plan (training, nutrition, cardio) offers the panel. */
export interface PlanLike {
  id: string
  name: string
  active: boolean
  template: boolean
}

export interface PlansPanelProps<P extends PlanLike> {
  /** "antrenman", "beslenme", "kardiyo" — used in labels. */
  noun: string
  /** Set on a student's page: their plans. Unset on the plans page: the templates. */
  memberId?: string
  plans: P[] | undefined
  isLoading: boolean
  error: Error | null
  templates: P[] | undefined
  /** Start options besides the templates, e.g. the standard nutrition scheme; the first is the default. */
  startOptions?: { value: string; label: string }[]
  summary: (plan: P) => string
  create: (name: string, start: string) => Promise<P>
  rename: (plan: P, name: string) => Promise<unknown>
  activate?: (plan: P) => Promise<unknown>
  remove: (plan: P) => Promise<unknown>
  assign: (plan: P, memberIds: string[]) => Promise<{ assigned: number }>
  download?: (plan: P) => Promise<void>
  /** Which kind of plan this is, for its "Geçmiş" (history) view. */
  historyKind: PlanKind
  editor: (plan: P) => ReactNode
}

/**
 * One place for a kind of plan: the plans as chips (the active one marked), the chosen plan's editor below, and the
 * few things done to a plan as buttons above it. The same panel is a student's plans (start one from a template,
 * make one active) and the template library (write one, give it to students).
 */
export function PlansPanel<P extends PlanLike>(props: PlansPanelProps<P>) {
  const { noun, memberId, plans, isLoading, error, templates, startOptions = [], summary } = props
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [showingHistory, setShowingHistory] = useState(false)
  const [notifying, setNotifying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const ordered = useMemo(() => plans ?? [], [plans])
  const fallback = ordered.find((plan) => plan.active) ?? ordered[0]
  const selected = ordered.find((plan) => plan.id === selectedId) ?? fallback

  useEffect(() => {
    if (!isLoading && ordered.length === 0) {
      setCreating(true)
    }
  }, [isLoading, ordered.length])

  const run = async (work: () => Promise<unknown>, done?: string) => {
    setBusy(true)
    setMessage(null)
    try {
      await work()
      if (done) setMessage(done)
    } catch (failure) {
      setMessage(failure instanceof Error ? failure.message : 'Bir şeyler ters gitti.')
    } finally {
      setBusy(false)
    }
  }

  if (isLoading) {
    return <div className="h-40 animate-pulse rounded-2xl border border-border bg-surface" />
  }
  if (error) {
    return <p className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">Yüklenemedi: {error.message}</p>
  }

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label={`${noun} planları`} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {ordered.map((plan) => {
          const isSelected = !creating && selected?.id === plan.id
          return (
            <button
              key={plan.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setCreating(false)
                setSelectedId(plan.id)
                setMessage(null)
              }}
              className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors ${
                isSelected ? 'glass-bubble border-white/10 text-text-primary' : 'border-border text-text-secondary hover:border-border-strong'
              }`}
            >
              <span className="max-w-[180px] truncate">{plan.name}</span>
              {plan.active ? <span className="rounded-full bg-success/15 px-2 py-0.5 text-success">Aktif</span> : null}
            </button>
          )
        })}
        <button
          type="button"
          role="tab"
          aria-selected={creating}
          onClick={() => setCreating(true)}
          className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-dashed px-4 text-xs font-semibold transition-colors ${
            creating ? 'border-primary text-primary' : 'border-border-strong text-text-secondary hover:border-primary hover:text-primary'
          }`}
        >
          <PlusIcon className="h-4 w-4" />
          {memberId ? 'Yeni plan' : 'Yeni şablon'}
        </button>
      </div>

      {creating ? (
        <NewPlanForm
          noun={noun}
          forMember={Boolean(memberId)}
          templates={templates ?? []}
          startOptions={startOptions}
          onCancel={ordered.length > 0 ? () => setCreating(false) : undefined}
          onCreate={async (name, start) => {
            const plan = await props.create(name, start)
            setSelectedId(plan.id)
            setCreating(false)
          }}
        />
      ) : selected ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface px-4 py-3">
            <div className="min-w-0">
              {renaming ? (
                <input
                  autoFocus
                  defaultValue={selected.name}
                  maxLength={120}
                  aria-label="Plan adı"
                  className={`${inputClasses} h-10`}
                  onBlur={(event) => {
                    setRenaming(false)
                    const name = event.target.value.trim()
                    if (name && name !== selected.name) void run(() => props.rename(selected, name))
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.currentTarget.blur()
                    if (event.key === 'Escape') setRenaming(false)
                  }}
                />
              ) : (
                <button type="button" onClick={() => setRenaming(true)} className="group flex min-h-10 max-w-full min-w-0 items-center gap-2 text-left">
                  <span className="truncate font-semibold text-text-primary">{selected.name}</span>
                  <PencilIcon className="h-3.5 w-3.5 shrink-0 text-text-muted group-hover:text-text-primary" />
                </button>
              )}
              <p className="text-xs text-text-muted">{summary(selected)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {memberId && !selected.active && props.activate ? (
                <Button type="button" size="sm" disabled={busy} onClick={() => void run(() => props.activate!(selected), 'Plan aktif yapıldı; üye artık bunu görüyor.')}>
                  Aktif yap
                </Button>
              ) : null}
              {props.download ? (
                <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void run(() => props.download!(selected))}>
                  <DownloadIcon className="h-4 w-4" />
                  PDF
                </Button>
              ) : null}
              {memberId && selected.active ? (
                <Button type="button" size="sm" variant="secondary" onClick={() => setNotifying(true)}>
                  Öğrenciye bildir
                </Button>
              ) : null}
              <Button type="button" size="sm" variant="secondary" onClick={() => setShowingHistory(true)}>
                Geçmiş
              </Button>
              <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => setAssigning(true)}>
                <UsersIcon className="h-4 w-4" />
                Öğrencilere ver
              </Button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                aria-label={`${selected.name} planını sil`}
                className="flex h-10 w-10 items-center justify-center rounded-full text-text-muted hover:bg-white/5 hover:text-error"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
          {message ? (
            <p role="status" className="text-xs text-text-secondary">
              {message}
            </p>
          ) : null}
          {props.editor(selected)}
        </>
      ) : null}

      {confirmingDelete && selected ? (
        <ConfirmDialog
          title="Planı Sil"
          confirmLabel="Evet, Sil"
          tone="danger"
          isPending={busy}
          description={`"${selected.name}" silinsin mi? ${memberId ? 'Bu plana girilmiş kayıtlar da silinebilir. ' : ''}Bu geri alınamaz.`}
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={() =>
            void run(async () => {
              await props.remove(selected)
              setSelectedId(null)
              setConfirmingDelete(false)
            })
          }
        />
      ) : null}

      {notifying && selected && memberId ? (
        <NotifyStudentDialog planId={selected.id} memberId={memberId} onClose={() => setNotifying(false)} />
      ) : null}
      {showingHistory && selected ? (
        <PlanHistoryDialog planId={selected.id} kind={props.historyKind} onClose={() => setShowingHistory(false)} />
      ) : null}
      {assigning && selected ? (
        <AssignDialog
          planName={selected.name}
          excludeMemberId={memberId}
          onClose={() => setAssigning(false)}
          onAssign={async (memberIds) => {
            const { assigned } = await props.assign(selected, memberIds)
            setAssigning(false)
            setMessage(`${assigned} öğrenciye kendi kopyası verildi ve aktif yapıldı.`)
          }}
        />
      ) : null}
    </div>
  )
}

function NewPlanForm({
  noun,
  forMember,
  templates,
  startOptions,
  onCancel,
  onCreate,
}: {
  noun: string
  forMember: boolean
  templates: PlanLike[]
  startOptions: { value: string; label: string }[]
  onCancel?: () => void
  onCreate: (name: string, start: string) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [start, setStart] = useState(startOptions[0]?.value ?? (forMember && templates[0] ? `sablon:${templates[0].id}` : 'bos'))
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('Bir ad ver.')
      return
    }
    setPending(true)
    setError(null)
    try {
      await onCreate(name.trim(), start)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Oluşturulamadı.')
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-dashed border-primary/50 bg-primary/5 p-4">
      <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-text-primary">
        {forMember ? `Yeni ${noun} planı` : `Yeni ${noun} şablonu`}
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-text-secondary">Ad</span>
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="Örn. Kasım bloğu" className={inputClasses} />
        </label>
        {forMember || startOptions.length > 0 ? (
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-text-secondary">Nereden başlasın?</span>
            <select value={start} onChange={(event) => setStart(event.target.value)} className={inputClasses}>
              {startOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
              {forMember
                ? templates.map((template) => (
                    <option key={template.id} value={`sablon:${template.id}`}>
                      Şablon: {template.name}
                    </option>
                  ))
                : null}
              {startOptions.length === 0 ? <option value="bos">Boş</option> : null}
            </select>
          </label>
        ) : null}
      </div>
      {forMember ? <p className="mt-2 text-xs text-text-muted">Yeni plan hemen aktif olur; üye eski planı artık görmez.</p> : null}
      {error ? (
        <p role="alert" className="mt-2 text-xs text-error">
          {error}
        </p>
      ) : null}
      <div className="mt-3 flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? 'Oluşturuluyor…' : 'Oluştur'}
        </Button>
        {onCancel ? (
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            Vazgeç
          </Button>
        ) : null}
      </div>
    </form>
  )
}

/** Who gets a copy: search, tick, give. Each student gets an independent copy, made active. */
function AssignDialog({
  planName,
  excludeMemberId,
  onClose,
  onAssign,
}: {
  planName: string
  excludeMemberId?: string
  onClose: () => void
  onAssign: (memberIds: string[]) => Promise<void>
}) {
  const { data: members, isLoading } = useMembers()
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !pending) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, pending])

  const visible = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('tr').replace(/^#/, '')
    return (members ?? []).filter(
      (member) =>
        member.id !== excludeMemberId &&
        member.status === 'ACTIVE' &&
        (term === '' ||
          member.fullName.toLocaleLowerCase('tr').includes(term) ||
          member.email.toLocaleLowerCase('tr').includes(term) ||
          String(member.memberNumber).includes(term)),
    )
  }, [members, search, excludeMemberId])

  const toggle = (id: string) =>
    setChosen((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })

  return (
    <div className="safe-top safe-bottom safe-x fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] backdrop-in sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label="Öğrencilere ver" className="sheet-up flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl glass-strong sm:rounded-3xl">
        <div className="border-b border-border p-4">
          <h2 className="font-display text-lg font-bold uppercase text-text-primary">Öğrencilere ver</h2>
          <p className="mt-1 text-xs text-text-secondary">
            "{planName}" seçtiğin her öğrenciye ayrı bir kopya olarak verilir ve aktif olur. Sonra birinin kopyasını değiştirmek
            diğerlerini etkilemez.
          </p>
          <input
            autoFocus
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            type="search"
            placeholder="Ad, e-posta ya da #numara"
            aria-label="Öğrenci ara"
            className={`${inputClasses} mt-3`}
          />
        </div>
        <ul className="flex-1 overflow-y-auto p-2">
          {isLoading ? <li className="p-3 text-sm text-text-muted">Yükleniyor…</li> : null}
          {!isLoading && visible.length === 0 ? <li className="p-3 text-sm text-text-muted">Eşleşen aktif öğrenci yok.</li> : null}
          {visible.map((member) => (
            <li key={member.id}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 hover:bg-white/5">
                <input type="checkbox" checked={chosen.has(member.id)} onChange={() => toggle(member.id)} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-text-primary">{member.fullName}</span>
                  <span className="block truncate text-xs text-text-muted">
                    {formatMemberNumber(member.memberNumber)} · {member.email}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        {error ? <p className="px-4 text-xs text-error">{error}</p> : null}
        <div className="flex items-center justify-between gap-2 border-t border-border p-4">
          <span className="text-xs text-text-secondary">{chosen.size} seçili</span>
          <span className="flex gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={onClose} disabled={pending}>
              Vazgeç
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={pending || chosen.size === 0}
              onClick={async () => {
                setPending(true)
                setError(null)
                try {
                  await onAssign([...chosen])
                } catch (failure) {
                  setError(failure instanceof Error ? failure.message : 'Verilemedi.')
                } finally {
                  setPending(false)
                }
              }}
            >
              {pending ? 'Veriliyor…' : `${chosen.size || ''} öğrenciye ver`.trim()}
            </Button>
          </span>
        </div>
      </div>
    </div>
  )
}

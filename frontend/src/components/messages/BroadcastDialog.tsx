import { useEffect, useMemo, useState } from 'react'

import { useMembers } from '@/api/adminMembersApi'
import { useBroadcastMessage } from '@/api/messagesApi'
import { localDate, tomorrowAtEight, useScheduleMessage } from '@/api/scheduledMessagesApi'
import { Button } from '@/components/ui/Button'
import { inputClasses, textareaClasses } from '@/components/ui/FormField'
import { formatDateTime } from '@/lib/date'

/**
 * "Toplu mesaj": one message to every active student, or to the ones ticked. Each gets it in their own thread with the
 * usual notification, so whatever they answer comes back one to one.
 */
export function BroadcastDialog({ onClose }: { onClose: () => void }) {
  const { data: members, isLoading } = useMembers()
  const broadcast = useBroadcastMessage()
  const scheduled = useScheduleMessage()
  const [later, setLater] = useState(false)
  const [when, setWhen] = useState(tomorrowAtEight)
  const pending = broadcast.isPending || scheduled.isPending
  const active = useMemo(() => (members ?? []).filter((member) => member.status === 'ACTIVE'), [members])
  const [chosen, setChosen] = useState<Set<string> | null>(null)
  const [body, setBody] = useState('')
  const [search, setSearch] = useState('')
  const selected = chosen ?? new Set(active.map((member) => member.id))

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !pending) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, pending])

  const term = search.trim().toLocaleLowerCase('tr')
  const visible = term ? active.filter((member) => member.fullName.toLocaleLowerCase('tr').includes(term)) : active
  const toggle = (id: string) => {
    const next = new Set(selected)
    if (!next.delete(id)) next.add(id)
    setChosen(next)
  }

  return (
    <div className="safe-top safe-bottom safe-x fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm backdrop-in sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label="Toplu mesaj" className="sheet-up flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-3xl border border-border bg-surface sm:rounded-3xl">
        <div className="border-b border-border p-4">
          <p className="text-sm font-bold uppercase tracking-wider text-text-primary">Toplu mesaj</p>
          <p className="text-xs text-text-muted">Herkes kendi yazışmasında görür; cevaplar sana tek tek gelir.</p>
        </div>
        {broadcast.isSuccess || scheduled.isSuccess ? (
          <div className="space-y-4 p-4">
            <p role="status" className="text-sm text-text-primary">
              {broadcast.isSuccess
                ? `${broadcast.data.sent} öğrenciye gönderildi.`
                : `${scheduled.data!.length} öğrenciye ${formatDateTime(scheduled.data![0].sendAt)} itibarıyla gönderilecek. Mesajlar'daki yazışmalarda "Zamanlanmış" olarak görünür; oradan iptal edebilirsin.`}
            </p>
            <Button type="button" size="sm" onClick={onClose}>
              Kapat
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-3 overflow-y-auto p-4">
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={4000}
                placeholder="Örn: Merhaba {ad}, bayram haftası salon kapalı; evde yapabileceğin antrenmanı Planlarım'a ekledim."
                aria-label="Mesaj"
                className={textareaClasses}
              />
              <p className="text-xs text-text-muted">
                <code className="text-text-secondary">{'{ad}'}</code> her öğrencinin adı,{' '}
                <code className="text-text-secondary">{'{adsoyad}'}</code> adı soyadı olarak gider.
              </p>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-text-secondary">
                  {selected.size} / {active.length} aktif öğrenci seçili
                </p>
                <button
                  type="button"
                  onClick={() => setChosen(selected.size === active.length ? new Set() : new Set(active.map((member) => member.id)))}
                  className="min-h-9 text-xs font-semibold text-primary hover:underline"
                >
                  {selected.size === active.length ? 'Hiçbiri' : 'Tümü'}
                </button>
              </div>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Öğrenci ara…"
                aria-label="Öğrenci ara"
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-text-primary focus:border-primary"
              />
              {isLoading ? <p className="text-xs text-text-muted">Yükleniyor…</p> : null}
              <ul className="space-y-1">
                {visible.map((member) => (
                  <li key={member.id}>
                    <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-white/5">
                      <input type="checkbox" checked={selected.has(member.id)} onChange={() => toggle(member.id)} className="h-4 w-4 accent-[var(--color-primary)]" />
                      <span className="text-sm text-text-primary">{member.fullName}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 pt-3">
              <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-text-secondary">
                <input type="checkbox" checked={later} onChange={(event) => setLater(event.target.checked)} className="h-4 w-4 accent-[var(--color-primary)]" />
                İleri bir saatte gönder
              </label>
              {later ? (
                <input
                  type="datetime-local"
                  aria-label="Gönderim zamanı"
                  value={when}
                  min={`${localDate(new Date())}T00:00`}
                  onChange={(event) => setWhen(event.target.value)}
                  className={`${inputClasses} w-auto`}
                />
              ) : null}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 p-4 pt-2">
              {broadcast.isError || scheduled.isError ? (
                <p className="mr-auto text-xs text-error">{(broadcast.error ?? scheduled.error)?.message}</p>
              ) : null}
              <Button type="button" size="sm" variant="secondary" onClick={onClose} disabled={pending}>
                Vazgeç
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={pending || body.trim() === '' || selected.size === 0 || (later && !when)}
                onClick={() =>
                  later
                    ? scheduled.mutate({ body: body.trim(), memberIds: [...selected], sendAt: new Date(when).toISOString() })
                    : broadcast.mutate({ body: body.trim(), memberIds: [...selected] })
                }
              >
                {pending ? 'Gönderiliyor…' : later ? `${selected.size} öğrenciye zamanla` : `${selected.size} öğrenciye gönder`}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

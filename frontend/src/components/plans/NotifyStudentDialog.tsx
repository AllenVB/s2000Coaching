import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { useSendCoachMessage } from '@/api/messagesApi'
import { Button } from '@/components/ui/Button'
import { textareaClasses } from '@/components/ui/FormField'
import { useAdminAuth } from '@/context/AdminAuthContext'
import { apiFetch } from '@/lib/api'
import { adminHeaders } from '@/lib/adminSession'

/**
 * "Öğrenciye bildir": a message that says what changed in the plan since its previous day ("Bench 80 → 82,5 kg"),
 * written by the server from the plan history. The coach edits it and sends it into the student's thread, which also
 * notifies their phone.
 */
export function NotifyStudentDialog({ planId, memberId, onClose }: { planId: string; memberId: string; onClose: () => void }) {
  const { token } = useAdminAuth()
  const summary = useQuery({
    queryKey: ['admin-plan-change-summary', planId],
    queryFn: () => apiFetch<{ text: string }>(`/api/admin/plans/${planId}/change-summary`, { headers: adminHeaders(token!) }),
    enabled: Boolean(token),
    staleTime: 0,
  })
  const send = useSendCoachMessage(memberId)
  const [text, setText] = useState<string | null>(null)
  const body = text ?? summary.data?.text ?? ''

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !send.isPending) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, send.isPending])

  return (
    <div className="safe-top safe-bottom safe-x fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm backdrop-in sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label="Öğrenciye bildir" className="sheet-up w-full max-w-lg rounded-t-3xl border border-border bg-surface p-4 sm:rounded-3xl">
        <p className="text-sm font-bold uppercase tracking-wider text-text-primary">Öğrenciye bildir</p>
        <p className="mb-3 text-xs text-text-muted">Değişiklikleri senin ağzından yazdım; düzeltip gönder. Mesajlar'a düşer, telefonuna bildirim gider.</p>
        {send.isSuccess ? (
          <div className="space-y-3">
            <p role="status" className="text-sm text-success">Gönderildi.</p>
            <Button type="button" size="sm" onClick={onClose}>
              Kapat
            </Button>
          </div>
        ) : (
          <>
            {summary.isLoading ? <p className="text-xs text-text-muted">Hazırlanıyor…</p> : null}
            <textarea
              value={body}
              onChange={(event) => setText(event.target.value)}
              maxLength={4000}
              rows={9}
              aria-label="Mesaj"
              className={textareaClasses}
            />
            <div className="mt-3 flex items-center justify-end gap-2">
              {send.isError ? <p className="mr-auto text-xs text-error">{send.error.message}</p> : null}
              <Button type="button" size="sm" variant="secondary" onClick={onClose} disabled={send.isPending}>
                Vazgeç
              </Button>
              <Button type="button" size="sm" disabled={send.isPending || body.trim() === ''} onClick={() => send.mutate({ body: body.trim() })}>
                {send.isPending ? 'Gönderiliyor…' : 'Gönder'}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

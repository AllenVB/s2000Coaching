import { useEffect, useState } from 'react'

import { previewOf, useSaveWelcomeMessage, useWelcomeMessage } from '@/api/welcomeMessageApi'
import { Button } from '@/components/ui/Button'
import { textareaClasses } from '@/components/ui/FormField'

const SUGGESTION =
  "Merhaba {ad}, aramıza hoş geldin! İlk iş başlangıç anketini doldur; planını ona göre hazırlayacağım. Aklına takılan her şeyi buradan yazabilirsin."

/**
 * "Hoş geldin mesajı": written once, sent by itself to every new student the moment their account opens, as a message
 * from the coach. Empty: off.
 */
export function WelcomeMessageDialog({ onClose }: { onClose: () => void }) {
  const { data, isLoading } = useWelcomeMessage()
  const save = useSaveWelcomeMessage()
  const [text, setText] = useState<string | null>(null)
  const value = text ?? data?.text ?? ''

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !save.isPending) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, save.isPending])

  const on = (data?.text ?? '').trim().length > 0
  return (
    <div className="safe-top safe-bottom safe-x fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm backdrop-in sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label="Hoş geldin mesajı" className="sheet-up flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-3xl border border-border bg-surface sm:rounded-3xl">
        <div className="border-b border-border p-4">
          <p className="text-sm font-bold uppercase tracking-wider text-text-primary">Hoş geldin mesajı</p>
          <p className="text-xs text-text-muted">
            {on ? 'Açık: ' : 'Kapalı: '}her yeni öğrencinin hesabı açılınca senin adına yazışmasına düşer, bildirim gider.
          </p>
        </div>
        <div className="space-y-3 overflow-y-auto p-4">
          {isLoading ? <p className="text-xs text-text-muted">Yükleniyor…</p> : null}
          <textarea
            value={value}
            onChange={(event) => setText(event.target.value)}
            maxLength={2000}
            rows={5}
            placeholder={SUGGESTION}
            aria-label="Hoş geldin mesajı"
            className={textareaClasses}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-text-muted">
              <code className="text-text-secondary">{'{ad}'}</code> öğrencinin adı olur. Boş bırakırsan kapanır.
            </p>
            {value.trim() === '' ? (
              <button type="button" onClick={() => setText(SUGGESTION)} className="min-h-9 text-xs font-semibold text-primary hover:underline">
                Örnek metni kullan
              </button>
            ) : null}
          </div>
          {value.trim() !== '' ? (
            <div className="rounded-xl border border-border bg-surface-elevated p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Ayşe şöyle görür</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-text-primary">{previewOf(value)}</p>
            </div>
          ) : null}
          {save.isSuccess ? (
            <p role="status" className="text-xs text-success">
              {save.data.text ? 'Kaydedildi. Bundan sonra katılan her öğrenciye gidecek.' : 'Kapatıldı.'}
            </p>
          ) : null}
          {save.isError ? <p className="text-xs text-error">{save.error.message}</p> : null}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border p-4">
          <Button type="button" size="sm" variant="secondary" onClick={onClose} disabled={save.isPending}>
            Kapat
          </Button>
          <Button type="button" size="sm" disabled={save.isPending || isLoading} onClick={() => save.mutate(value)}>
            {save.isPending ? 'Kaydediliyor…' : 'Kaydet'}
          </Button>
        </div>
      </div>
    </div>
  )
}

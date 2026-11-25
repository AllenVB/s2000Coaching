import { useEffect, useRef, type ReactNode } from 'react'

import { Button } from '@/components/ui/Button'
import { CloseIcon } from '@/components/ui/icons'

interface ConfirmDialogProps {
  title: string
  description?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  tone?: 'primary' | 'danger'
  isPending?: boolean
  error?: string | null
  onConfirm: () => void
  onCancel: () => void
}

/** Blocking yes/no prompt used before creating or deleting a member. */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = 'Vazgeç',
  tone = 'primary',
  isPending = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    confirmRef.current?.focus()
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPending) {
        onCancel()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isPending, onCancel])

  return (
    // On a phone it is a sheet along the bottom edge, where the thumb already is; tapping the dimmed page above it is
    // "Vazgeç". From sm up it is the usual centred box.
    <div
      className="backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isPending) onCancel()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="sheet-up glass-strong safe-bottom relative w-full max-w-md overflow-hidden rounded-t-[28px] sm:rounded-3xl sm:pb-0"
      >
        <span aria-hidden="true" className="mx-auto mt-2 block h-1 w-10 rounded-full bg-border-strong sm:hidden" />
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <h3
            id="confirm-dialog-title"
            className="text-sm font-bold uppercase tracking-wider text-text-primary"
          >
            {title}
          </h3>
          <button
            type="button"
            aria-label="Kapat"
            onClick={onCancel}
            disabled={isPending}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/5 text-text-secondary hover:text-text-primary disabled:opacity-50 sm:h-8 sm:w-8"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 pb-5 pt-1">
          {description ? <div className="text-sm leading-relaxed text-text-secondary">{description}</div> : null}
          {error ? <p className="text-xs text-error">{error}</p> : null}

          {/* On a phone, stacked full-width and "Vazgeç" lowest, as iOS sheets do: the spot the thumb lands on by habit
              must never be the one that deletes. Side by side from sm up. */}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={onCancel} disabled={isPending}>
              {cancelLabel}
            </Button>
            <Button
              ref={confirmRef}
              type="button"
              variant={tone === 'danger' ? 'danger' : 'primary'}
              onClick={onConfirm}
              disabled={isPending}
            >
              {isPending ? 'İşleniyor…' : confirmLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'

import { Button } from '@/components/ui/Button'
import { DownloadIcon } from '@/components/ui/icons'

/** "PDF indir", busy while the file is built (the first time it also loads the PDF code), with its own error line. */
export function PdfButton({ onDownload, label = 'PDF indir', disabled = false }: { onDownload: () => Promise<void>; label?: string; disabled?: boolean }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      await onDownload()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'PDF hazırlanamadı.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button type="button" size="sm" variant="secondary" disabled={busy || disabled} onClick={() => void run()}>
        <DownloadIcon className="h-4 w-4" />
        {busy ? 'Hazırlanıyor…' : label}
      </Button>
      {error ? (
        <span role="alert" className="text-xs text-error">
          PDF hazırlanamadı: {error}
        </span>
      ) : null}
    </span>
  )
}

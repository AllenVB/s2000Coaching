import { useEffect, useState } from 'react'

import { Button } from '@/components/ui/Button'
import { DownloadIcon } from '@/components/ui/icons'
import { ReadyFileButton } from '@/components/ui/ReadyFileButton'
import { preloadPdfTools } from '@/lib/pdf/downloadPlans'
import { TapToSave } from '@/lib/pdf/savePdf'

/**
 * "PDF indir", busy while the file is built, with its own error line. The PDF code and font load in the background
 * once the button is on screen. If the phone wants one more tap before it shares the finished file, the button turns
 * into "Hazır · Kaydet".
 */
export function PdfButton({ onDownload, label = 'PDF indir', disabled = false }: { onDownload: () => Promise<void>; label?: string; disabled?: boolean }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState<File | null>(null)

  useEffect(() => {
    preloadPdfTools()
  }, [])

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      await onDownload()
    } catch (failure) {
      if (failure instanceof TapToSave) setReady(failure.file)
      else setError(failure instanceof Error ? failure.message : 'PDF hazırlanamadı.')
    } finally {
      setBusy(false)
    }
  }

  if (ready) {
    return <ReadyFileButton file={ready} onDone={() => setReady(null)} />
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

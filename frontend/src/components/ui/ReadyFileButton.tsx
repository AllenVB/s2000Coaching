import { useState } from 'react'

import { Button } from '@/components/ui/Button'
import { DownloadIcon } from '@/components/ui/icons'
import { handOver } from '@/lib/pdf/savePdf'

/**
 * "Hazır · Kaydet": shown when a file is built but the phone wants one more tap before it opens its share sheet (the
 * tap that started the build has expired). This tap hands the file over at once.
 */
export function ReadyFileButton({ file, onDone }: { file: File; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null)
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button
        type="button"
        size="sm"
        onClick={() => {
          setError(null)
          handOver(file).then(onDone, (failure: unknown) => setError(failure instanceof Error ? failure.message : 'Kaydedilemedi.'))
        }}
      >
        <DownloadIcon className="h-4 w-4" />
        Hazır · Kaydet
      </Button>
      {error ? (
        <span role="alert" className="text-xs text-error">
          {error}
        </span>
      ) : null}
    </span>
  )
}

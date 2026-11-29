import { useState } from 'react'

import { useMemberAuth } from '@/context/MemberAuthContext'
import { apiFetchBlob } from '@/lib/api'
import { todayIso } from '@/lib/date'
import { memberHeaders } from '@/lib/memberSession'
import { TapToSave, saveFile } from '@/lib/pdf/savePdf'
import { ReadyFileButton } from '@/components/ui/ReadyFileButton'

/**
 * "Verilerimi indir" (KVKK article 11): one ZIP with every record the site keeps about the member, their photos and the
 * files in their messages. On a phone it opens the share sheet (save to Files, send by e-mail); elsewhere it downloads.
 */
export function DataExportCard() {
  const { session } = useMemberAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [file, setFile] = useState<File | null>(null)

  const download = async () => {
    setBusy(true)
    setError(null)
    setDone(false)
    try {
      const blob = await apiFetchBlob('/api/member/me/export', memberHeaders(session!.token))
      await saveFile(blob, `verilerim-${todayIso()}.zip`, 'application/zip')
      setDone(true)
    } catch (cause) {
      if (cause instanceof TapToSave) setFile(cause.file)
      else setError(cause instanceof Error ? cause.message : 'İndirilemedi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Verilerim" className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-text-primary">Verilerim</h2>
      <p className="text-xs leading-relaxed text-text-secondary">
        Sitede seninle ilgili tutulan her şeyin bir kopyası: ölçümler, takipler, antrenman ve beslenme kayıtları,
        koçunla yazışmaların, fotoğrafların ve sesli mesajlar. Tek bir ZIP dosyası olarak iner; içindeki BENIOKU.txt
        neyin nerede olduğunu anlatır.
      </p>
      {file ? (
        <div className="mt-4">
          <ReadyFileButton
            file={file}
            onDone={() => {
              setFile(null)
              setDone(true)
            }}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void download()}
          disabled={busy}
          className="mt-4 inline-flex min-h-11 items-center rounded-full border border-border px-5 text-xs font-semibold uppercase tracking-wide text-text-primary transition-colors hover:border-primary/60 disabled:opacity-50"
        >
          {busy ? 'Hazırlanıyor…' : 'Verilerimi indir'}
        </button>
      )}
      <div aria-live="polite">
        {done ? <p className="mt-2 text-xs text-success">Dosyan hazır.</p> : null}
        {error ? <p className="mt-2 text-xs text-error">{error}</p> : null}
      </div>
    </section>
  )
}

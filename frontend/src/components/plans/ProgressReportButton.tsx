import { useEffect, useState } from 'react'

import { ReadyFileButton } from '@/components/ui/ReadyFileButton'

import { todayIso } from '@/lib/date'
import { buildProgressReport } from '@/lib/progressReport'
import { preloadPdfTools } from '@/lib/pdf/downloadPlans'
import { TapToSave, fileSlug, saveFile } from '@/lib/pdf/savePdf'
import type { CheckIn } from '@/types/checkIn'
import type { Measurement } from '@/types/measurement'
import type { DailyMood } from '@/types/mood'
import type { WorkoutLog } from '@/types/training'

export interface ProgressData {
  measurements?: Measurement[]
  workouts?: WorkoutLog[]
  checkIns?: CheckIn[]
  moods?: DailyMood[]
}

/**
 * "Aylık rapor (PDF)": the last thirty days on paper, for the member to keep or the coach to go through on a call.
 * Waits until the data is loaded; the PDF code and font load on the first press.
 */
export function ProgressReportButton({ memberName, data, label = 'Aylık rapor (PDF)' }: { memberName: string; data: ProgressData; label?: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const ready = Boolean(data.measurements && data.workouts && data.checkIns && data.moods)

  useEffect(() => {
    preloadPdfTools()
  }, [])

  const download = async () => {
    setBusy(true)
    setError(null)
    try {
      const today = todayIso()
      const report = buildProgressReport({
        memberName,
        today,
        measurements: data.measurements ?? [],
        workouts: data.workouts ?? [],
        checkIns: data.checkIns ?? [],
        moods: data.moods ?? [],
      })
      const { buildProgressPdf } = await import('@/lib/pdf/progressPdf')
      const blob = await buildProgressPdf(report)
      await saveFile(blob, `${fileSlug(memberName)}-aylik-rapor-${today}.pdf`, 'application/pdf')
    } catch (cause) {
      if (cause instanceof TapToSave) setFile(cause.file)
      else setError(cause instanceof Error ? cause.message : 'Rapor hazırlanamadı.')
    } finally {
      setBusy(false)
    }
  }

  if (file) {
    return <ReadyFileButton file={file} onDone={() => setFile(null)} />
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => void download()}
        disabled={!ready || busy}
        className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-xs font-semibold uppercase tracking-wide text-text-primary transition-colors hover:border-primary/60 disabled:opacity-50"
      >
        {busy ? 'Hazırlanıyor…' : label}
      </button>
      {error ? <span className="text-xs text-error">{error}</span> : null}
    </span>
  )
}

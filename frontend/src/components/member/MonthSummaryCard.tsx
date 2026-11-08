import { Link } from 'react-router-dom'

import { useMyMeasurements } from '@/api/measurementsApi'
import { useMyWorkoutLogs } from '@/api/trainingApi'
import { todayIso } from '@/lib/date'
import { summariseMonth } from '@/lib/memberMonth'
import { formatAmount } from '@/lib/weeklyNutrition'

/**
 * "Son 30 gün" on Programlarım: what the member did lately, in their own numbers, so that progress is visible to
 * them and not only to the coach. Read from what they already logged; nothing is stored here.
 */
export function MonthSummaryCard() {
  const { data: logs } = useMyWorkoutLogs()
  const { data: measurements } = useMyMeasurements()
  if (!logs || !measurements) {
    return null
  }
  const summary = summariseMonth(
    logs.map((log) => log.performedOn),
    measurements.map((entry) => ({ measuredOn: entry.measuredOn, weightKg: entry.weightKg })),
    todayIso(),
  )
  const delta = summary.workoutDays - summary.previousWorkoutDays

  return (
    <section className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:p-6" aria-labelledby="son-30-gun">
      <h2 id="son-30-gun" className="mb-4 text-sm font-bold uppercase tracking-wider text-text-primary">
        Son 30 gün
      </h2>
      <dl className="grid grid-cols-3 gap-3">
        <Tile
          label="Antrenman"
          value={`${summary.workoutDays} gün`}
          hint={summary.previousWorkoutDays > 0 || summary.workoutDays > 0 ? comparison(delta) : undefined}
        />
        <Tile label="Aktif hafta" value={`${summary.activeWeeks} / 4`} hint="en az bir antrenman" />
        <Tile
          label="Kilo"
          value={summary.weightChangeKg === null ? '—' : `${summary.weightChangeKg > 0 ? '+' : ''}${formatAmount(summary.weightChangeKg)} kg`}
          hint={summary.weightChangeKg === null ? 'iki tartı gerekir' : 'ilk ve son tartı'}
        />
      </dl>
      {summary.workoutDays === 0 ? (
        <p className="mt-4 text-xs leading-relaxed text-text-secondary">
          Son 30 günde antrenman kaydı yok. Küçük başla: bugünkü antrenmanını{' '}
          <Link to="/uye/gunluk" className="font-semibold text-primary hover:underline">
            Günlük Kayıt
          </Link>
          &apos;a gir; koçun görüp ona göre ayarlasın.
        </p>
      ) : null}
    </section>
  )
}

function comparison(delta: number): string {
  if (delta === 0) {
    return 'önceki 30 günle aynı'
  }
  return delta > 0 ? `önceki 30 güne göre +${delta}` : `önceki 30 güne göre ${delta}`
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface-elevated p-3">
      <dt className="text-xs font-semibold uppercase tracking-wider text-text-muted">{label}</dt>
      <dd className="mt-1 font-display text-lg font-bold text-text-primary sm:text-xl">{value}</dd>
      {hint ? <p className="mt-0.5 text-xs text-text-muted">{hint}</p> : null}
    </div>
  )
}

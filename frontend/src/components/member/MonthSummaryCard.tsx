import { Link } from 'react-router-dom'

import { useMyCheckIns } from '@/api/checkInApi'
import { useMyMeasurements } from '@/api/measurementsApi'
import { useMyMoods } from '@/api/moodApi'
import { useMemberRecordSource } from '@/api/monthlyRecordApi'
import { useMyWorkoutLogs } from '@/api/trainingApi'
import { ProgressReportButton } from '@/components/plans/ProgressReportButton'
import { useMemberAuth } from '@/context/MemberAuthContext'
import { todayIso } from '@/lib/date'
import { summariseMonth } from '@/lib/memberMonth'
import { formatChange, trendsOf } from '@/lib/monthlyTrend'
import { formatAmount } from '@/lib/weeklyNutrition'

/**
 * "Son 30 gün" on Planlarım: what the member did lately, in their own numbers, so that progress is visible to
 * them and not only to the coach. Read from what they already logged; nothing is stored here.
 */
export function MonthSummaryCard() {
  const { data: logs } = useMyWorkoutLogs()
  const { data: measurements } = useMyMeasurements()
  const { data: checkIns } = useMyCheckIns()
  const { data: moods } = useMyMoods()
  const { records: monthly } = useMemberRecordSource()
  const { session } = useMemberAuth()
  if (!logs || !measurements) {
    return null
  }
  const summary = summariseMonth(
    logs.map((log) => log.performedOn),
    measurements.map((entry) => ({ measuredOn: entry.measuredOn, weightKg: entry.weightKg })),
    todayIso(),
  )
  const delta = summary.workoutDays - summary.previousWorkoutDays
  // Weight is entered once a month now: its change is from the last monthly table to the one before.
  const weight = trendsOf(monthly ?? []).find((trend) => trend.key === 'weightKg')

  return (
    <section className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:p-6" aria-labelledby="son-30-gun">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="son-30-gun" className="text-sm font-bold uppercase tracking-wider text-text-primary">
          Son 30 gün
        </h2>
        <ProgressReportButton
          memberName={session?.member.fullName ?? 'Ben'}
          data={{ measurements, workouts: logs, checkIns, moods }}
          label="Raporu indir (PDF)"
        />
      </div>
      <dl className="grid grid-cols-3 gap-3">
        <Tile
          label="Antrenman"
          value={`${summary.workoutDays} gün`}
          hint={summary.previousWorkoutDays > 0 || summary.workoutDays > 0 ? comparison(delta) : undefined}
        />
        <Tile label="Aktif hafta" value={`${summary.activeWeeks} / 4`} hint="en az bir antrenman" />
        <Tile
          label="Kilo"
          value={weight?.change != null ? `${formatChange(weight.change)} kg` : weight ? `${formatAmount(weight.latest.value)} kg` : '—'}
          hint={weight?.change != null ? 'önceki aylık tabloya göre' : weight ? 'son aylık tablo' : 'aylık tablo gerekir'}
        />
      </dl>
      {summary.workoutDays === 0 ? (
        <p className="mt-4 text-xs leading-relaxed text-text-secondary">
          Son 30 günde antrenman kaydı yok. Küçük başla:{' '}
          <Link to="/uye/planlarim?sekme=antrenman&gorunum=gir" className="font-semibold text-primary hover:underline">
            bugünkü antrenmanını gir
          </Link>
          ; koçun görüp ona göre ayarlasın.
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

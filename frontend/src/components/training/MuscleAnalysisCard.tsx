import { useMemo } from 'react'

import { todayIso } from '@/lib/date'
import { formatChange } from '@/lib/monthlyTrend'
import { analyseMuscles, type Balance, type Finding, type MuscleRow, type MuscleStatus } from '@/lib/muscleAnalysis'
import { planExercisesById } from '@/lib/muscleMap'
import type { TrainingPlan, WorkoutLog } from '@/types/training'

const STATUS: Record<MuscleStatus, { label: string; text: string; bar: string }> = {
  none: { label: 'Çalışılmadı', text: 'text-text-muted', bar: 'bg-text-muted/40' },
  low: { label: 'Az', text: 'text-warning', bar: 'bg-warning' },
  good: { label: 'Yerinde', text: 'text-success', bar: 'bg-success' },
  high: { label: 'Fazla', text: 'text-error', bar: 'bg-error' },
}

const TONE: Record<Finding['tone'], string> = {
  warn: 'border-warning/40 bg-warning/10',
  info: 'border-border-strong bg-surface-elevated',
  good: 'border-success/40 bg-success/10',
}

const TONE_DOT: Record<Finding['tone'], string> = { warn: 'bg-warning', info: 'bg-text-muted', good: 'bg-success' }

function lastWorked(daysAgo: number | null): string {
  if (daysAgo === null) return '—'
  if (daysAgo === 0) return 'bugün'
  return daysAgo === 1 ? 'dün' : `${daysAgo} gün önce`
}

/**
 * "Kas Analizi": the last seven days of logged sets read against the weekly ranges that grow a muscle: which muscles
 * got too little, enough or too much, how often and when each was trained, how the week compares with the one before,
 * and whether pushing and pulling, upper and lower body and the two sides of the legs are in proportion.
 */
export function MuscleAnalysisCard({
  logs,
  plans,
  who = 'member',
}: {
  logs: WorkoutLog[]
  plans: (TrainingPlan | null | undefined)[]
  who?: 'member' | 'coach'
}) {
  const analysis = useMemo(() => analyseMuscles(logs, planExercisesById(plans), todayIso()), [logs, plans])
  const you = who === 'member'

  return (
    <section aria-labelledby="kas-analizi" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 id="kas-analizi" className="mb-1 text-sm font-bold uppercase tracking-wider text-text-primary">
        Kas Analizi
      </h2>
      <p className="mb-5 text-xs leading-relaxed text-text-secondary">
        Son 7 günde {you ? 'girdiğin' : 'girilen'} çalışma setleri, her kas için haftalık hedef aralığıyla karşılaştırıldı.
        Yardımcı kaslar setin bir kısmı kadar sayılır; ısınma setleri sayılmaz.
      </p>

      {!analysis.hasData ? (
        <p className="rounded-xl border border-dashed border-border-strong p-3 text-xs text-text-muted">
          Son iki haftada {you ? 'girdiğin' : 'girilmiş'} antrenman seti yok; analiz için kayıt gerekiyor.
        </p>
      ) : (
        <div className="space-y-6">
          <dl className="grid grid-cols-3 gap-2 text-center">
            <Stat label="Etkin set" value={analysis.totalSets.toLocaleString('tr-TR')} />
            <Stat label="Antrenman günü" value={String(analysis.trainingDays)} />
            <Stat label="Hedefte kas" value={`${analysis.inRange}`} />
          </dl>

          <ul className="space-y-2" aria-label="Bulgular">
            {analysis.findings.map((finding) => (
              <li key={finding.text} className={`flex gap-3 rounded-xl border p-3 text-xs leading-relaxed text-text-primary ${TONE[finding.tone]}`}>
                <span aria-hidden="true" className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${TONE_DOT[finding.tone]}`} />
                <span className="min-w-0">{finding.text}</span>
              </li>
            ))}
          </ul>

          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-text-secondary">Denge</h3>
            <ul className="space-y-3">
              {analysis.balances.map((entry) => (
                <BalanceRow key={entry.key} entry={entry} />
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-text-secondary">Kas kas</h3>
            <p className="mb-3 text-xs text-text-muted">Çubuğun açık bandı haftalık hedef aralığıdır.</p>
            <ul className="space-y-1.5">
              {analysis.rows.map((row) => (
                <MuscleLine key={row.muscle} row={row} />
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-surface-elevated px-2 py-3">
      <dd className="font-display text-xl font-extrabold text-text-primary">{value}</dd>
      <dt className="mt-0.5 text-xs text-text-muted">{label}</dt>
    </div>
  )
}

function BalanceRow({ entry }: { entry: Balance }) {
  const total = entry.a + entry.b
  const share = total === 0 ? 50 : Math.round((entry.a / total) * 100)
  const ok = entry.verdict === 'balanced'
  return (
    <li>
      <div className="mb-1 flex items-baseline justify-between gap-3 text-xs">
        <span className="font-semibold text-text-primary">{entry.label}</span>
        <span className={ok ? 'text-success' : entry.verdict === 'none' ? 'text-text-muted' : 'text-warning'}>
          {ok ? 'Dengede' : entry.verdict === 'none' ? 'Veri yok' : 'Dengesiz'}
        </span>
      </div>
      <div className="flex h-2 overflow-hidden rounded-full bg-surface-high" role="img" aria-label={`${entry.aLabel} yüzde ${share}, ${entry.bLabel} yüzde ${100 - share}`}>
        <span className="block h-full bg-primary" style={{ width: `${share}%` }} />
        <span className="block h-full bg-text-muted/50" style={{ width: `${100 - share}%` }} />
      </div>
      <div className="mt-1 flex justify-between gap-3 text-xs text-text-muted">
        <span className="min-w-0 truncate">
          {entry.aLabel}: {entry.a.toLocaleString('tr-TR')}
        </span>
        <span className="min-w-0 truncate text-right">
          {entry.bLabel}: {entry.b.toLocaleString('tr-TR')}
        </span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-text-secondary">{entry.note}</p>
    </li>
  )
}

function MuscleLine({ row }: { row: MuscleRow }) {
  const status = STATUS[row.status]
  const scale = Math.max(row.max * 1.3, row.sets)
  const change = row.sets - row.previous
  return (
    <li className="rounded-lg px-1 py-1.5">
      <div className="flex items-center gap-3 text-xs">
        <span className="w-28 shrink-0 truncate font-semibold text-text-primary">{row.label}</span>
        <span className="relative h-2 min-w-0 flex-1 basis-0 overflow-hidden rounded-full bg-surface-high" role="img" aria-label={`${row.label}: ${row.sets} set, hedef ${row.min}–${row.max}`}>
          <span
            aria-hidden="true"
            className="absolute inset-y-0 bg-white/15"
            style={{ left: `${(row.min / scale) * 100}%`, width: `${((row.max - row.min) / scale) * 100}%` }}
          />
          <span aria-hidden="true" className={`absolute inset-y-0 left-0 rounded-full ${status.bar}`} style={{ width: `${(row.sets / scale) * 100}%` }} />
        </span>
        <span className="w-12 shrink-0 text-right tabular-nums text-text-secondary">{row.sets.toLocaleString('tr-TR')} set</span>
      </div>
      <p className="mt-1 text-xs text-text-muted">
        <span className={status.text}>{status.label}</span>
        {' · '}
        {row.days} gün · son: {lastWorked(row.lastDaysAgo)}
        {row.previous > 0 || row.sets > 0 ? ` · geçen haftaya göre ${formatChange(change)}` : ''}
      </p>
    </li>
  )
}

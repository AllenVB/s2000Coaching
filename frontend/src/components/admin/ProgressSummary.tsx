import { trendOf, type FigureTrend } from '@/lib/progressSummary'
import { formatAmount } from '@/lib/weeklyNutrition'
import type { ProgressPoint } from '@/components/charts/ProgressChart'

/** The part of a figure this summary needs; the data page's own metric list fits it as it is. */
export interface SummaryMetric {
  key: string
  label: string
  unit: string
  group: 'Aylık' | 'Haftalık' | 'Günlük'
  /** Worked out from the tape figures rather than measured. */
  estimate?: boolean
  decimals: number
  points: ProgressPoint[]
}

const GROUPS = ['Aylık', 'Haftalık', 'Günlük'] as const

/**
 * Everything one member has entered, read at once: for every figure with at least two records, where it
 * started, where it is, how far it moved and a small line of the way there. The figure list below it
 * still draws any one of them in full; this is the view for "how is this person doing" without pressing
 * "Grafik Oluştur" on forty rows one by one.
 *
 * <p>It states movement and nothing else. Whether more or less is better depends on the member's goal,
 * which the coach knows and a list of numbers does not.
 */
export function ProgressSummary({ metrics }: { metrics: SummaryMetric[] }) {
  const withTrend = metrics.flatMap((metric) => {
    const trend = trendOf(metric.points)
    return trend ? [{ metric, trend }] : []
  })
  // Figures with a single record have a value but no movement yet; they are counted, not hidden.
  const single = metrics.filter((metric) => metric.points.length === 1).length

  return (
    <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h3 className="text-sm font-bold uppercase tracking-wider text-text-primary">Gelişim Özeti</h3>
      <p className="mt-1 text-xs leading-relaxed text-text-secondary">
        Her değerin ilk kaydından sonuncusuna değişimi. Ayrıntılı grafik için aşağıdaki listeyi kullanın.
      </p>

      {withTrend.length === 0 ? (
        <p className="mt-4 text-sm italic text-text-muted">
          Gelişim göstermek için bir değerin en az iki kaydı olmalı; öğrenci henüz yeterli veri girmedi.
        </p>
      ) : (
        <div className="mt-4 space-y-5">
          {GROUPS.map((group) => {
            const rows = withTrend.filter(({ metric }) => metric.group === group)
            if (rows.length === 0) {
              return null
            }
            return (
              <div key={group}>
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-text-muted">{group}</h4>
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {rows.map(({ metric, trend }) => (
                    <li key={metric.key}>
                      <TrendCard metric={metric} trend={trend} />
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      )}

      {single > 0 && withTrend.length > 0 ? (
        <p className="mt-4 text-[11px] text-text-muted">
          {single} değerin yalnızca bir kaydı var; gelişim için en az iki kayıt gerekir.
        </p>
      ) : null}
    </section>
  )
}

function TrendCard({ metric, trend }: { metric: SummaryMetric; trend: FigureTrend }) {
  const unit = metric.unit ? ` ${metric.unit}` : ''
  const arrow = trend.direction === 'up' ? '▲' : trend.direction === 'down' ? '▼' : '●'
  const word = trend.direction === 'up' ? 'arttı' : trend.direction === 'down' ? 'azaldı' : 'değişmedi'

  return (
    <div className="flex h-full flex-col rounded-xl border border-border bg-surface-elevated p-4">
      <p className="text-xs font-semibold text-text-primary">
        {metric.label}
        {metric.estimate ? <span className="ml-1.5 font-normal text-text-muted">tahmin</span> : null}
      </p>

      <p className="mt-1 font-display text-2xl font-extrabold leading-none text-text-primary">
        {formatAmount(roundTo(trend.last.value, metric.decimals))}
        <span className="ml-1 text-xs font-semibold text-text-muted">{metric.unit}</span>
      </p>

      <p className="mt-2 text-xs text-text-secondary">
        <span aria-hidden="true" className="mr-1 text-[10px]">{arrow}</span>
        <span className="sr-only">{word}: </span>
        {trend.direction === 'flat'
          ? 'Değişmedi'
          : `${signed(roundTo(trend.change, metric.decimals))}${unit}${trend.percent === null ? '' : ` (${signed(roundTo(trend.percent, 1))}%)`}`}
      </p>
      <p className="mt-0.5 text-[11px] text-text-muted">
        {formatAmount(roundTo(trend.first.value, metric.decimals))}
        {unit} → {formatAmount(roundTo(trend.last.value, metric.decimals))}
        {unit} · {spanLabel(trend.days)} · {trend.count} kayıt
      </p>

      <Sparkline points={metric.points} className="mt-3 h-8 w-full text-primary" />
    </div>
  )
}

/**
 * The shape of the figure over time, nothing more: no axes, no numbers. Positioned by the real
 * date, as the full chart is, so two records a year apart do not look like two a day apart.
 */
function Sparkline({ points, className = '' }: { points: ProgressPoint[]; className?: string }) {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date))
  const values = sorted.map((point) => point.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const t0 = Date.parse(sorted[0]!.date)
  const span = Date.parse(sorted[sorted.length - 1]!.date) - t0

  const coords = sorted.map((point, index) => {
    // Records all on one day have no time to spread over; fall back to even spacing.
    const x = span === 0 ? (index / (sorted.length - 1)) * 100 : ((Date.parse(point.date) - t0) / span) * 100
    // 2–26 inside a 28-high box keeps the stroke and the end dot from touching the edges.
    const y = max === min ? 14 : 26 - ((point.value - min) / (max - min)) * 24
    return [x, y] as const
  })
  const last = coords[coords.length - 1]!

  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" className={className} aria-hidden="true">
      <polyline
        points={coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {/* The end point is a zero-length stroke with a round cap, not a circle: the box is stretched to fit
          the card, which would turn a circle into an ellipse, while a non-scaling stroke stays round. */}
      <path
        d={`M${last[0].toFixed(1)} ${last[1].toFixed(1)}h0`}
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

const roundTo = (value: number, decimals: number) => {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

/** "+2,4" / "-1,1": the sign is the point of showing a change, so a positive one gets its own. */
const signed = (value: number) => (value > 0 ? `+${formatAmount(value)}` : formatAmount(value))

/** "5 hafta" rather than "35 gün": the unit a coach thinks in once it is more than a few days. */
function spanLabel(days: number): string {
  if (days < 14) return `${days} gün`
  if (days < 60) return `${Math.round(days / 7)} hafta`
  return `${Math.round(days / 30)} ay`
}

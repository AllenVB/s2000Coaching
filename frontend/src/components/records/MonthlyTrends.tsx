import { useMemo, useState } from 'react'

import {
  formatChange,
  monthsBetween,
  shortMonth,
  summaryOf,
  trendsOf,
  verdictOf,
  type FigureTrend,
  type Verdict,
} from '@/lib/monthlyTrend'
import { formatPeriod, type FigureKey, type MonthlyRecord } from '@/types/monthlyRecord'

/** Text colour and arrow for each verdict; the colour is never the only sign (the arrow and the words say it too). */
const TONE: Record<Verdict, { text: string; badge: string; word: string }> = {
  better: { text: 'text-success', badge: 'border-success/40 bg-success/10 text-success', word: 'gelişme' },
  worse: { text: 'text-error', badge: 'border-error/40 bg-error/10 text-error', word: 'gerileme' },
  steady: { text: 'text-text-muted', badge: 'border-border bg-surface-elevated text-text-muted', word: 'sabit' },
  neutral: { text: 'text-text-secondary', badge: 'border-border-strong bg-surface-elevated text-text-secondary', word: 'değişim' },
}

const arrow = (change: number | null) => (change === null || change === 0 ? '•' : change > 0 ? '▲' : '▼')

const number = (value: number) => value.toLocaleString('tr-TR', { maximumFractionDigits: 1 })

/**
 * How the monthly figures are moving: a card for each figure with its latest value and its change since the month
 * before, in green where it is progress and red where it slipped, and under it the picked figure month by month as a
 * line whose every step is coloured the same way. Nothing shows until a first table is saved.
 */
export function MonthlyTrends({ records }: { records: MonthlyRecord[] }) {
  const trends = useMemo(() => trendsOf(records), [records])
  const [picked, setPicked] = useState<FigureKey | null>(null)
  if (trends.length === 0) return null

  const active = trends.find((trend) => trend.key === picked) ?? trends.find((trend) => trend.key === 'weightKg') ?? trends[0]
  const compared = trends.filter((trend) => trend.verdict !== null)
  const summary = summaryOf(trends)

  return (
    <section aria-labelledby="monthly-trends" className="space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <header className="space-y-2">
        <h2 id="monthly-trends" className="text-sm font-bold uppercase tracking-wider text-text-primary">
          Gelişimin
        </h2>
        {compared.length > 0 ? (
          <>
            <p className="text-xs text-text-secondary">
              Bir önceki kayda göre. Bir ölçüye dokun, ay ay nasıl gittiğini gör.
            </p>
            <ul className="flex flex-wrap gap-2 text-xs font-semibold">
              {(['better', 'worse', 'steady', 'neutral'] as const)
                .filter((verdict) => summary[verdict] > 0)
                .map((verdict) => (
                  <li key={verdict} className={`rounded-full border px-2.5 py-1 ${TONE[verdict].badge}`}>
                    {summary[verdict]} {TONE[verdict].word}
                  </li>
                ))}
            </ul>
          </>
        ) : (
          <p className="text-xs text-text-secondary">
            İlk tablon kayıtlı. Gelişimini görmek için sonraki ayın tablosunu da gir; aradaki fark burada çizilecek.
          </p>
        )}
      </header>

      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {trends.map((trend) => (
          <li key={trend.key} className="min-w-0">
            <TrendCard trend={trend} selected={trend.key === active.key} onPick={() => setPicked(trend.key)} />
          </li>
        ))}
      </ul>

      <TrendDetail key={active.key} trend={active} />

      <p className="text-xs leading-relaxed text-text-muted">
        Yeşil: hedefe uygun yön (omuz, göğüs, kol ve bacak çevresinin büyümesi, bel çevresinin küçülmesi). Kilo, boyun ve
        kalça için renk yok; ne anlama geldiği hedefine göre değişir. {number(0.4)} cm'den küçük farklar ölçüm payı sayılıp
        sabit gösterilir.
      </p>
    </section>
  )
}

function TrendCard({ trend, selected, onPick }: { trend: FigureTrend; selected: boolean; onPick: () => void }) {
  const tone = trend.verdict ? TONE[trend.verdict] : null
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={selected}
      className={`flex w-full min-w-0 flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors ${
        selected ? 'border-primary bg-primary/5' : 'border-border bg-surface-elevated hover:border-border-strong'
      }`}
    >
      <span className="truncate text-xs font-semibold uppercase tracking-wide text-text-muted">{trend.label}</span>
      <span className="text-lg font-bold tabular-nums text-text-primary">
        {number(trend.latest.value)} <span className="text-xs font-medium text-text-muted">{trend.unit}</span>
      </span>
      {trend.change !== null && tone ? (
        <span
          className={`inline-flex w-fit items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums ${tone.badge}`}
          aria-label={`Önceki kayda göre ${formatChange(trend.change)} ${trend.unit}, ${tone.word}`}
        >
          <span aria-hidden="true">{arrow(trend.change)}</span>
          {formatChange(trend.change)} {trend.unit}
        </span>
      ) : (
        <span className="text-xs text-text-muted">İlk kayıt</span>
      )}
      <Sparkline trend={trend} />
    </button>
  )
}

/** The figure's months as a thin line, the last step in its colour: a glance, not a chart to read values from. */
function Sparkline({ trend }: { trend: FigureTrend }) {
  const W = 120
  const H = 28
  const { points } = trend
  if (points.length < 2) return <span className="block h-7" aria-hidden="true" />
  const first = points[0].period
  const span = Math.max(1, monthsBetween(first, points[points.length - 1].period))
  const values = points.map((point) => point.value)
  const low = Math.min(...values)
  const range = Math.max(...values) - low || 1
  const x = (period: string) => 2 + (monthsBetween(first, period) / span) * (W - 4)
  const y = (value: number) => H - 3 - ((value - low) / range) * (H - 6)
  const tone = trend.verdict ? TONE[trend.verdict].text : 'text-text-secondary'
  const last = points[points.length - 1]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-7 w-full" aria-hidden="true" preserveAspectRatio="none">
      <polyline
        points={points.map((point) => `${x(point.period)},${y(point.value)}`).join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        className="text-text-muted"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={x(last.period)} cy={y(last.value)} r={3} fill="currentColor" className={tone} />
    </svg>
  )
}

function TrendDetail({ trend }: { trend: FigureTrend }) {
  const { points } = trend
  const overall = trend.overall ? TONE[trend.overall] : null
  // Newest first in the list under the chart, each month with its step from the one before.
  const rows = points
    .map((point, index) => {
      const before = index > 0 ? points[index - 1] : null
      const change = before ? Math.round((point.value - before.value) * 10) / 10 : null
      return { point, change, verdict: verdictOf(trend.key, trend.unit, change) }
    })
    .reverse()

  return (
    <div className="space-y-3 rounded-xl border border-border bg-canvas/40 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-sm font-bold text-text-primary">{trend.label}</h3>
        {trend.sinceFirst !== null && overall ? (
          <p className={`text-xs font-semibold ${overall.text}`}>
            {formatPeriod(points[0].period)}'den beri {arrow(trend.sinceFirst)} {formatChange(trend.sinceFirst)} {trend.unit}
          </p>
        ) : null}
      </div>

      {points.length > 1 ? (
        <TrendChart trend={trend} />
      ) : (
        <p className="text-xs text-text-secondary">
          Şimdilik tek kayıt var: {formatPeriod(points[0].period)} · {number(points[0].value)} {trend.unit}. Bir sonraki
          tabloyla çizgi oluşacak.
        </p>
      )}

      {points.length > 1 ? (
        <dl className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg bg-surface px-3 py-2">
            <dt className="text-text-muted">En yüksek</dt>
            <dd className="font-semibold tabular-nums text-text-primary">
              {number(trend.highest.value)} {trend.unit} <span className="font-normal text-text-muted">· {shortMonth(trend.highest.period)}</span>
            </dd>
          </div>
          <div className="rounded-lg bg-surface px-3 py-2">
            <dt className="text-text-muted">En düşük</dt>
            <dd className="font-semibold tabular-nums text-text-primary">
              {number(trend.lowest.value)} {trend.unit} <span className="font-normal text-text-muted">· {shortMonth(trend.lowest.period)}</span>
            </dd>
          </div>
        </dl>
      ) : null}

      <table className="w-full border-collapse text-xs">
        <caption className="sr-only">{trend.label}, ay ay</caption>
        <tbody>
          {rows.map(({ point, change, verdict }) => (
            <tr key={point.period} className="border-t border-border/60">
              <th scope="row" className="py-1.5 pr-3 text-left font-medium text-text-secondary">
                {formatPeriod(point.period)}
              </th>
              <td className="py-1.5 text-right tabular-nums text-text-primary">
                {number(point.value)} {trend.unit}
              </td>
              <td className={`w-24 py-1.5 text-right font-semibold tabular-nums ${verdict ? TONE[verdict].text : 'text-text-muted'}`}>
                {change === null ? '' : `${arrow(change)} ${formatChange(change)}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const CHART = { w: 340, h: 170, left: 8, right: 8, top: 26, bottom: 24 }

/** The months on a real time axis; each step to the next is drawn in its verdict's colour, each month labelled. */
function TrendChart({ trend }: { trend: FigureTrend }) {
  const { points } = trend
  const first = points[0].period
  const span = Math.max(1, monthsBetween(first, points[points.length - 1].period))
  const values = points.map((point) => point.value)
  const high = Math.max(...values)
  const low = Math.min(...values)
  const pad = (high - low || Math.max(high * 0.03, 1)) * 0.2
  const plotW = CHART.w - CHART.left - CHART.right
  const plotH = CHART.h - CHART.top - CHART.bottom
  const x = (period: string) => CHART.left + 10 + (monthsBetween(first, period) / span) * (plotW - 20)
  const y = (value: number) => CHART.top + plotH - ((value - (low - pad)) / (high - low + pad * 2)) * plotH

  // Label every month while there is room; with many, every few, always the first and the last.
  const every = Math.ceil(points.length / 6)
  const labelled = (index: number) => index === 0 || index === points.length - 1 || (index % every === 0 && points.length - 1 - index >= every / 2)
  const showValues = points.length <= 8

  return (
    <svg viewBox={`0 0 ${CHART.w} ${CHART.h}`} className="w-full" role="img" aria-label={`${trend.label}, ay ay çizgi grafiği`}>
      <line x1={CHART.left} x2={CHART.w - CHART.right} y1={CHART.h - CHART.bottom} y2={CHART.h - CHART.bottom} stroke="currentColor" className="text-border" />
      {points.slice(1).map((point, index) => {
        const before = points[index]
        const verdict = verdictOf(trend.key, trend.unit, Math.round((point.value - before.value) * 10) / 10)
        const tone = verdict ? TONE[verdict].text : 'text-text-secondary'
        return (
          <line
            key={point.period}
            x1={x(before.period)}
            y1={y(before.value)}
            x2={x(point.period)}
            y2={y(point.value)}
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            className={tone}
          />
        )
      })}
      {points.map((point, index) => {
        const before = index > 0 ? points[index - 1] : null
        const verdict = before ? verdictOf(trend.key, trend.unit, Math.round((point.value - before.value) * 10) / 10) : null
        const tone = verdict ? TONE[verdict].text : 'text-text-secondary'
        const isEdge = index === 0 || index === points.length - 1
        return (
          <g key={point.period}>
            <circle cx={x(point.period)} cy={y(point.value)} r={4.5} fill="currentColor" className={tone} />
            <circle cx={x(point.period)} cy={y(point.value)} r={1.8} fill="currentColor" className="text-canvas" />
            {showValues || isEdge ? (
              <text x={x(point.period)} y={y(point.value) - 9} textAnchor="middle" fontSize={11} className="fill-current font-semibold text-text-primary">
                {number(point.value)}
              </text>
            ) : null}
            {labelled(index) ? (
              <text x={x(point.period)} y={CHART.h - 7} textAnchor="middle" fontSize={10} className="fill-current text-text-muted">
                {shortMonth(point.period)}
              </text>
            ) : null}
          </g>
        )
      })}
    </svg>
  )
}

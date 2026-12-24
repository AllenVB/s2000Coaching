import { useMemo, useState } from 'react'

import { SectionTabs } from '@/components/ui/SectionTabs'
import { Chip, ChipStrip } from '@/components/ui/ChipStrip'
import { formatDate, todayIso } from '@/lib/date'
import { daysBetween, shortDate } from '@/lib/monthlyTrend'
import {
  labelledMarks,
  pointsInRange,
  trackedDays,
  WEIGHT_RANGES,
  weightSummary,
  type TrackedExercise,
  type WeightPoint,
  type WeightRange,
} from '@/lib/weightTracking'
import type { WorkoutLog } from '@/types/training'

const kg = (value: number) => value.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
const signed = (value: number) => (value === 0 ? '0' : `${value > 0 ? '+' : '−'}${kg(Math.abs(value))}`)
const toneOf = (change: number) => (change > 0 ? 'text-success' : change < 0 ? 'text-error' : 'text-text-muted')

const RANGE_TABS = WEIGHT_RANGES.map((months) => ({ value: String(months), label: `${months} ay` }))

/**
 * "Ağırlık takibi": pick a training day, then one of its exercises, and see the weight move over the last 1, 3 or 6
 * months. Each workout is one point (its heaviest set), the points are joined, and the same figures are listed below.
 */
export function WeightTracker({ logs }: { logs: WorkoutLog[] }) {
  const days = useMemo(() => trackedDays(logs), [logs])
  const [dayKey, setDayKey] = useState<string | null>(null)
  const [exerciseKey, setExerciseKey] = useState<string | null>(null)
  const [range, setRange] = useState<WeightRange>(3)

  const day = days.find((entry) => entry.key === dayKey) ?? days[0]
  const open = day?.exercises.find((entry) => entry.key === exerciseKey)

  return (
    <section aria-labelledby="agirlik-takibi" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 id="agirlik-takibi" className="mb-1 text-sm font-bold uppercase tracking-wider text-text-primary">
        Ağırlık takibi
      </h2>
      {day ? (
        <>
          <p className="mb-4 text-xs leading-relaxed text-text-secondary">
            Antrenman gününü seç, harekete dokun. Her nokta o antrenmanın en ağır setidir.
          </p>
          <ChipStrip label="Antrenman günü" className="mb-4">
            {days.map((entry) => (
              <Chip key={entry.key} selected={entry.key === day.key} onClick={() => setDayKey(entry.key)}>
                {entry.name}
              </Chip>
            ))}
          </ChipStrip>
          <ul className="space-y-2">
            {day.exercises.map((exercise) => {
              const isOpen = exercise === open
              const last = exercise.points[exercise.points.length - 1]
              return (
                <li key={exercise.key} className={`rounded-xl border bg-surface-elevated ${isOpen ? 'border-primary/60' : 'border-border'}`}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExerciseKey(isOpen ? null : exercise.key)}
                    className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left"
                  >
                    <span className="min-w-0 text-sm font-semibold text-text-primary">{exercise.name}</span>
                    <span className="flex shrink-0 items-center gap-2 text-xs tabular-nums text-text-secondary">
                      {last ? `Son ${kg(last.weightKg)} kg` : 'Kilo yok'}
                      <span aria-hidden="true" className={`text-primary transition-transform ${isOpen ? 'rotate-180' : ''}`}>
                        ▾
                      </span>
                    </span>
                  </button>
                  {isOpen ? (
                    <div className="border-t border-border p-3 sm:p-4">
                      <ExerciseWeights exercise={exercise} range={range} onRange={setRange} />
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <p className="mt-2 text-sm italic text-text-muted">Öğrenci antrenman kaydettikçe ağırlık grafiği burada çizilir.</p>
      )}
    </section>
  )
}

function ExerciseWeights({ exercise, range, onRange }: { exercise: TrackedExercise; range: WeightRange; onRange: (range: WeightRange) => void }) {
  const points = pointsInRange(exercise.points, todayIso(), range)
  const summary = weightSummary(points)
  const latest = exercise.points[exercise.points.length - 1]

  if (!latest) {
    return <p className="text-xs text-text-muted">Bu harekette ağırlık girilmemiş; çizilecek kilo yok.</p>
  }
  return (
    <>
      <SectionTabs label="Dönem" tabs={RANGE_TABS} value={String(range)} onChange={(value) => onRange(Number(value) as WeightRange)} />
      {summary ? (
        <>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="text-base font-bold tabular-nums text-text-primary">
              {points.length > 1 ? `${kg(summary.first.weightKg)} → ${kg(summary.last.weightKg)} kg` : `${kg(summary.last.weightKg)} kg`}
              {points.length > 1 ? (
                <span className={`ml-2 text-xs font-semibold ${toneOf(summary.change)}`}>
                  {signed(summary.change)} kg{summary.change !== 0 ? ` (%${Math.abs(summary.percent)})` : ''}
                </span>
              ) : null}
            </p>
            <p className="text-xs text-text-muted">
              En ağır {kg(summary.highest.weightKg)} kg · {points.length} antrenman
            </p>
          </div>
          <WeightChart key={range} points={points} label={exercise.name} />
          {points.length === 1 ? (
            <p className="mt-2 text-xs text-text-muted">Bu dönemde tek kayıt var; bir sonraki antrenmanla noktalar birleşir.</p>
          ) : null}
          <WeightTable points={points} label={exercise.name} />
        </>
      ) : (
        <p className="text-xs text-text-muted">
          Son {range} ayda ağırlık kaydı yok. Son kayıt: {formatDate(latest.on)}, {kg(latest.weightKg)} kg.
        </p>
      )}
    </>
  )
}

/** The points as rows, newest first, each with its step from the workout before. */
function WeightTable({ points, label }: { points: WeightPoint[]; label: string }) {
  const rows = points
    .map((point, index) => ({ point, change: index > 0 ? Math.round((point.weightKg - points[index - 1].weightKg) * 100) / 100 : null }))
    .reverse()
  return (
    <div className="mt-3 max-h-72 overflow-y-auto">
      <table className="w-full border-collapse text-xs">
        <caption className="sr-only">{label}, antrenman antrenman en ağır set</caption>
        <thead>
          <tr className="text-text-muted">
            <th scope="col" className="py-1.5 pr-2 text-left font-medium">Tarih</th>
            <th scope="col" className="py-1.5 text-right font-medium">Ağırlık</th>
            <th scope="col" className="py-1.5 text-right font-medium">Tekrar</th>
            <th scope="col" className="w-20 py-1.5 pr-1 text-right font-medium">Fark</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ point, change }) => (
            <tr key={point.on} className="border-t border-border/60 tabular-nums">
              <th scope="row" className="py-1.5 pr-2 text-left font-medium text-text-secondary">{formatDate(point.on)}</th>
              <td className="py-1.5 text-right font-semibold text-text-primary">{kg(point.weightKg)} kg</td>
              <td className="py-1.5 text-right text-text-secondary">{point.reps}</td>
              <td className={`py-1.5 pr-1 text-right font-semibold ${toneOf(change ?? 0)}`}>{change === null ? '' : signed(change)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const CHART = { w: 340, h: 180, side: 20, top: 26, bottom: 24 }

/** The workouts on a real time axis, joined by one line, each point with its weight where there is room for it. */
function WeightChart({ points, label }: { points: WeightPoint[]; label: string }) {
  const first = points[0].on
  const span = Math.max(1, daysBetween(first, points[points.length - 1].on))
  const values = points.map((point) => point.weightKg)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const pad = (high - low || Math.max(high * 0.1, 1)) * 0.2
  const plotW = CHART.w - CHART.side * 2
  const plotH = CHART.h - CHART.top - CHART.bottom
  const marks = points.map((point) => ({
    ...point,
    x: points.length === 1 ? CHART.w / 2 : CHART.side + (daysBetween(first, point.on) / span) * plotW,
    y: CHART.top + plotH - ((point.weightKg - (low - pad)) / (high - low + pad * 2)) * plotH,
  }))
  const xs = marks.map((mark) => mark.x)
  const valued = labelledMarks(xs, 30)
  const dated = labelledMarks(xs, 42)
  const radius = marks.length > 30 ? 2.5 : 4

  return (
    <svg
      viewBox={`0 0 ${CHART.w} ${CHART.h}`}
      className="mx-auto block w-full max-w-lg"
      role="img"
      aria-label={`${label} ağırlık grafiği: ${points.map((point) => `${shortDate(point.on)} ${kg(point.weightKg)} kg`).join(', ')}`}
    >
      <line x1={8} x2={CHART.w - 8} y1={CHART.h - CHART.bottom} y2={CHART.h - CHART.bottom} stroke="currentColor" className="text-border" />
      {marks.length > 1 ? (
        <polyline
          points={marks.map((mark) => `${mark.x},${mark.y}`).join(' ')}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-primary"
        />
      ) : null}
      {marks.map((mark, index) => (
        <g key={mark.on}>
          <circle cx={mark.x} cy={mark.y} r={radius} fill="currentColor" className="text-primary">
            <title>{`${formatDate(mark.on)}: ${kg(mark.weightKg)} kg × ${mark.reps}`}</title>
          </circle>
          {valued.has(index) ? (
            <text x={mark.x} y={mark.y - 9} textAnchor="middle" fontSize={11} className="fill-current font-semibold text-text-primary">
              {kg(mark.weightKg)}
            </text>
          ) : null}
          {dated.has(index) ? (
            <text x={mark.x} y={CHART.h - 7} textAnchor="middle" fontSize={10} className="fill-current text-text-muted">
              {shortDate(mark.on)}
            </text>
          ) : null}
        </g>
      ))}
    </svg>
  )
}

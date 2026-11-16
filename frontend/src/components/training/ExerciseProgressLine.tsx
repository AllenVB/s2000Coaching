import { exerciseProgress, sparklinePath } from '@/lib/exerciseProgress'
import type { WeightEntry } from '@/types/training'

const kg = (value: number) => `${value.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} kg`

/**
 * The member's own progress on one exercise, at a glance while training: a small line of the top weight of their
 * last sessions and, in words, where they started and where they are. Nothing until two sessions carry a weight.
 */
export function ExerciseProgressLine({ history }: { history: WeightEntry[] | undefined }) {
  const progress = exerciseProgress(history)
  if (!progress) {
    return null
  }
  const width = 96
  const height = 28
  const change =
    progress.change === 0 ? 'aynı' : `${progress.change > 0 ? '+' : '−'}${kg(Math.abs(progress.change))}`
  return (
    <div className="mb-3 flex items-center gap-3 rounded-xl border border-border bg-surface-elevated px-3 py-2">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="shrink-0">
        <polyline
          points={sparklinePath(progress.points, width, height)}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          className="text-primary"
        />
      </svg>
      <p className="text-xs leading-snug text-text-secondary">
        Son {progress.points.length} antrenman: {kg(progress.first)} → <strong className="text-text-primary">{kg(progress.last)}</strong>{' '}
        <span className={progress.change > 0 ? 'text-success' : 'text-text-muted'}>({change})</span>
        {progress.best > progress.last ? <span className="block text-text-muted">En iyisi {kg(progress.best)}</span> : null}
      </p>
    </div>
  )
}

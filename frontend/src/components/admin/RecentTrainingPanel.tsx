import { Link } from 'react-router-dom'

import { useCoachActivity } from '@/api/coachActivityApi'
import { formatDate } from '@/lib/date'
import type { CoachActivity } from '@/types/coachActivity'
import type { SetLog } from '@/types/training'

/**
 * The management summary's window onto what members have been entering: the same feed the bell
 * shows, laid out to be read rather than glanced at. Each row carries the numbers the member
 * typed, because "trained on Tuesday" is not something a coach can act on and "3 × 10 × 80 kg"
 * is. The whole row opens that member's training tab.
 */
export function RecentTrainingPanel({ limit = 8 }: { limit?: number }) {
  const { data: entries, isLoading, isError } = useCoachActivity(limit)

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">
          Üyelerin Son Girdiği Antrenmanlar
        </h2>
        <Link to="/yonetim/ogrenciler" className="inline-flex min-h-10 items-center text-xs font-medium text-primary hover:underline">
          Üyeler
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-14 animate-pulse rounded-xl border border-border bg-surface-elevated" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-sm italic text-text-muted">Liste yüklenemedi.</p>
      ) : !entries || entries.length === 0 ? (
        <p className="text-sm italic text-text-muted">Üyeler henüz antrenman kaydı girmedi.</p>
      ) : (
        <ul className="space-y-2">
          {entries.map((entry) => (
            <li key={entry.id}>
              <Link
                to={`/yonetim/ogrenciler/${entry.memberId}/antrenmanlar`}
                className="block rounded-xl border border-border bg-surface-elevated px-4 py-3 transition-colors hover:border-primary/40"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold text-text-primary">
                    {entry.memberName}
                    <span className="ml-2 text-xs font-normal text-text-muted">#{entry.memberNumber}</span>
                  </span>
                  <span className="text-xs text-text-muted">
                    {entry.dayName} · {formatDate(entry.performedOn)}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-text-secondary">{describe(entry)}</p>
                {entry.note ? (
                  <p className="mt-1 text-xs italic text-text-muted">“{entry.note}”</p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Each exercise once, with its set count and heaviest working set. */
function describe(entry: CoachActivity): string {
  if (entry.sets.length === 0) {
    return 'Set girilmemiş'
  }
  const byExercise = new Map<string, SetLog[]>()
  for (const set of entry.sets) {
    const name = set.exerciseName || 'Hareket'
    const list = byExercise.get(name)
    if (list) list.push(set)
    else byExercise.set(name, [set])
  }
  return [...byExercise.entries()]
    .map(([name, rows]) => {
      const heaviest = rows.reduce(
        (top, row) => ((row.weightKg ?? 0) > (top.weightKg ?? 0) ? row : top),
        rows[0]!,
      )
      const load = heaviest.weightKg === null ? 'vücut ağırlığı' : `${heaviest.weightKg} kg`
      return `${name} ${rows.length}×${heaviest.reps}×${load}`
    })
    .join(' · ')
}

import { useMemo } from 'react'

import { progressRecords } from '@/lib/bestSet'
import { formatChange } from '@/lib/monthlyTrend'
import { formatDate } from '@/lib/date'
import type { WorkoutLog } from '@/types/training'

const kg = (value: number) => value.toLocaleString('tr-TR', { maximumFractionDigits: 1 })

/**
 * "Gelişim kayıtlarım": for every exercise only the best set of each workout, the one with the highest estimated
 * one-rep max (20 kg × 6 counts for more than 10 kg × 10). The set that is a new record is marked, and each session
 * shows how its estimate moved from the one before.
 */
export function BestSetProgress({ logs }: { logs: WorkoutLog[] }) {
  const records = useMemo(() => progressRecords(logs), [logs])
  if (records.length === 0) return null

  return (
    <section aria-labelledby="best-sets" className="space-y-3">
      <div>
        <h2 id="best-sets" className="text-sm font-bold uppercase tracking-wider text-text-primary">
          Gelişim kayıtlarım
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-text-muted">
          Her antrenmanda her hareketin yalnızca en güçlü seti tutulur: ağırlık ve tekrardan hesaplanan tahmini 1 tekrar
          maksimuma (1RM) göre. Örneğin 20 kg × 6, 10 kg × 10'dan daha yüksek sayılır. 12'den fazla tekrarlı setler
          hesaba katılmaz.
        </p>
      </div>
      <ul className="space-y-2.5">
        {records.map((exercise) => {
          const latest = exercise.sessions[exercise.sessions.length - 1]
          const shown = exercise.sessions.slice(-5).reverse()
          return (
            <li key={exercise.name} className="rounded-xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="text-sm font-semibold text-text-primary">{exercise.name}</h3>
                <span className="text-xs tabular-nums text-text-secondary">
                  Son en iyi: <strong className="text-text-primary">{kg(latest.reps)} × {kg(latest.weightKg)} kg</strong> · 1RM ≈ {kg(latest.oneRepMaxKg)} kg
                </span>
              </div>
              <table className="mt-3 w-full border-collapse text-xs">
                <caption className="sr-only">{exercise.name}, antrenman başına en iyi set</caption>
                <tbody>
                  {shown.map((session) => (
                    <tr key={session.on} className="border-t border-border/60">
                      <th scope="row" className="py-1.5 pr-2 text-left font-medium text-text-muted">
                        {formatDate(session.on)}
                      </th>
                      <td className="py-1.5 tabular-nums text-text-primary">
                        {session.reps} × {kg(session.weightKg)} kg
                        {session.record ? (
                          <span className="ml-2 rounded-full border border-success/40 bg-success/10 px-2 py-0.5 text-[12px] font-semibold text-success">
                            Rekor
                          </span>
                        ) : null}
                      </td>
                      <td className="py-1.5 text-right tabular-nums text-text-secondary">≈ {kg(session.oneRepMaxKg)}</td>
                      <td
                        className={`w-14 py-1.5 text-right font-semibold tabular-nums ${
                          session.change === null || session.change === 0 ? 'text-text-muted' : session.change > 0 ? 'text-success' : 'text-error'
                        }`}
                      >
                        {session.change === null ? '' : `${session.change > 0 ? '▲' : session.change < 0 ? '▼' : '•'} ${formatChange(session.change)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

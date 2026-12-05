import { setsText } from '@/lib/muscleHeat'
import { balances } from '@/lib/muscleVolume'
import type { Muscle } from '@/types/training'

/** Push vs pull, quads vs hamstrings, front vs back: each pair as a split bar with a line on what falls behind. */
export function BalanceCard({ sets }: { sets: (muscle: Muscle) => number }) {
  const pairs = balances(sets)
  if (pairs.every((pair) => pair.verdict === 'empty')) return null
  return (
    <section aria-labelledby="kas-denge" className="space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 id="kas-denge" className="text-sm font-bold uppercase tracking-wider text-text-primary">
        Denge
      </h2>
      {pairs.map((pair) => {
        const total = pair.left.sets + pair.right.sets
        const leftShare = total > 0 ? (pair.left.sets / total) * 100 : 50
        const even = pair.verdict === 'balanced'
        const bar = even ? 'bg-success' : pair.verdict === 'empty' ? 'bg-text-muted/50' : 'bg-primary'
        return (
          <div key={pair.key} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="text-sm font-bold text-text-primary">{pair.title}</span>
              <span className={`font-bold ${even ? 'text-success' : 'text-text-secondary'}`}>
                {setsText(Math.round(pair.left.sets * 10) / 10)} / {setsText(Math.round(pair.right.sets * 10) / 10)}
              </span>
            </div>
            <div
              className="flex h-2 overflow-hidden rounded-full bg-surface-high"
              role="img"
              aria-label={`${pair.left.label} yüzde ${Math.round(leftShare)}, ${pair.right.label} yüzde ${100 - Math.round(leftShare)}`}
            >
              <span className={`block h-full min-w-0 ${pair.verdict === 'right' ? 'bg-surface-high' : bar}`} style={{ width: `${leftShare}%` }} />
              <span className="block h-full w-0.5 bg-canvas" />
              <span className={`block h-full min-w-0 flex-1 ${pair.verdict === 'left' ? 'bg-surface-high' : bar}`} />
            </div>
            <div className="flex justify-between text-xs text-text-muted">
              <span>{pair.left.label}</span>
              <span>{pair.right.label}</span>
            </div>
            {!even ? <p className="text-xs leading-relaxed text-text-secondary">{pair.text}</p> : null}
          </div>
        )
      })}
      <p className="text-xs leading-relaxed text-text-muted">
        İki taraf arasında 1,5 kattan büyük fark uyarı sayılır; birbirine yakın çalışma duruş ve eklem sağlığı için önerilir.
      </p>
    </section>
  )
}

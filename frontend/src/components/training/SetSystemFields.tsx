import { inputClasses } from '@/components/ui/FormField'
import { PlusIcon, TrashIcon } from '@/components/ui/icons'
import type { ClusterDraft, DropDraft } from '@/lib/setSystemDrafts'
import { DROP_PERCENTS, MAX_DROPS } from '@/types/training'

/**
 * Under a drop set: how many drops, the reps of each drop, and how much lighter each one is. The coach picks the
 * drops and the percent from lists and types the reps ("8-10", "tükeniş").
 */
export function DropFields({ setNumber, value, onChange }: { setNumber: number; value: DropDraft; onChange: (next: DropDraft) => void }) {
  return (
    <div className="mt-1.5 grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)_minmax(0,1fr)] gap-1.5 rounded-lg border border-primary/30 bg-primary/5 p-2">
      <label className="min-w-0">
        <span className="mb-0.5 block text-xs font-semibold text-text-secondary">Düşüş sayısı</span>
        <select
          value={value.count}
          onChange={(event) => onChange({ ...value, count: Number(event.target.value) })}
          aria-label={`${setNumber}.set düşüş sayısı`}
          className={inputClasses}
        >
          {Array.from({ length: MAX_DROPS }, (_, index) => index + 1).map((count) => (
            <option key={count} value={count}>
              {count}
            </option>
          ))}
        </select>
      </label>
      <label className="min-w-0">
        <span className="mb-0.5 block text-xs font-semibold text-text-secondary">Düşüş tekrarı</span>
        <input
          value={value.reps}
          onChange={(event) => onChange({ ...value, reps: event.target.value })}
          maxLength={16}
          placeholder="örn. 8-10"
          aria-label={`${setNumber}.set düşüş tekrarı`}
          className={inputClasses}
        />
      </label>
      <label className="min-w-0">
        <span className="mb-0.5 block text-xs font-semibold text-text-secondary">Ağırlık −%</span>
        <select
          value={value.percent}
          onChange={(event) => onChange({ ...value, percent: Number(event.target.value) })}
          aria-label={`${setNumber}.set ağırlık düşüş yüzdesi`}
          className={inputClasses}
        >
          {DROP_PERCENTS.map((percent) => (
            <option key={percent} value={percent}>
              %{percent}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

/**
 * The clusters of an exercise: which consecutive sets form one, the short rest between them, and the rep step from one
 * set to the next. Changing the step fills the later sets' reps from the first (10 and -2 make 10, 8, 6).
 */
export function ClusterEditor({
  sets,
  clusters,
  onChange,
  onStep,
}: {
  /** How many sets the exercise has. */
  sets: number
  clusters: ClusterDraft[]
  onChange: (next: ClusterDraft[]) => void
  /** Called when a cluster's step or range changes, so the form can fill the reps. */
  onStep: (cluster: ClusterDraft) => void
}) {
  // The first set that is not in a cluster yet and has another set after it.
  const taken = new Set(clusters.flatMap((cluster) => Array.from({ length: cluster.toSet - cluster.fromSet + 1 }, (_, at) => cluster.fromSet + at)))
  const free = Array.from({ length: sets - 1 }, (_, index) => index + 1).find((set) => !taken.has(set) && !taken.has(set + 1))

  const update = (index: number, patch: Partial<ClusterDraft>) => {
    const next = clusters.map((cluster, at) => (at === index ? { ...cluster, ...patch } : cluster))
    onChange(next)
    if ('step' in patch || 'fromSet' in patch || 'toSet' in patch) onStep(next[index])
  }

  return (
    <div className="mt-4 rounded-lg border border-border p-3">
      <p className="text-xs font-bold uppercase tracking-wider text-text-primary">Küme (cluster)</p>
      <p className="mt-0.5 text-xs text-text-muted">Ardışık setleri kısa bir dinlenmeyle tek blok gibi yaptır.</p>
      {clusters.length > 0 ? (
        <ul className="mt-2 space-y-2">
          {clusters.map((cluster, index) => (
            <li key={index} className="grid grid-cols-2 gap-1.5 sm:grid-cols-[1fr_1fr_1fr_1fr_auto] sm:items-end">
              <label className="min-w-0">
                <span className="mb-0.5 block text-xs font-semibold text-text-secondary">İlk set</span>
                <select
                  value={cluster.fromSet}
                  onChange={(event) => {
                    const fromSet = Number(event.target.value)
                    update(index, { fromSet, toSet: Math.max(cluster.toSet, fromSet + 1) })
                  }}
                  aria-label={`${index + 1}. küme ilk set`}
                  className={inputClasses}
                >
                  {Array.from({ length: Math.max(1, sets - 1) }, (_, at) => at + 1).map((set) => (
                    <option key={set} value={set}>
                      {set}.set
                    </option>
                  ))}
                </select>
              </label>
              <label className="min-w-0">
                <span className="mb-0.5 block text-xs font-semibold text-text-secondary">Son set</span>
                <select
                  value={cluster.toSet}
                  onChange={(event) => update(index, { toSet: Number(event.target.value) })}
                  aria-label={`${index + 1}. küme son set`}
                  className={inputClasses}
                >
                  {Array.from({ length: Math.max(0, sets - cluster.fromSet) }, (_, at) => cluster.fromSet + at + 1).map((set) => (
                    <option key={set} value={set}>
                      {set}.set
                    </option>
                  ))}
                </select>
              </label>
              <label className="min-w-0">
                <span className="mb-0.5 block text-xs font-semibold text-text-secondary">Arada dinlenme</span>
                <input
                  value={cluster.rest}
                  onChange={(event) => update(index, { rest: event.target.value })}
                  inputMode="numeric"
                  placeholder="sn (örn. 15)"
                  aria-label={`${index + 1}. küme arası dinlenme saniyesi`}
                  className={inputClasses}
                />
              </label>
              <label className="min-w-0">
                <span className="mb-0.5 block text-xs font-semibold text-text-secondary">Tekrar farkı</span>
                <input
                  value={cluster.step}
                  onChange={(event) => update(index, { step: event.target.value })}
                  inputMode="text"
                  placeholder="örn. -2"
                  aria-label={`${index + 1}. küme setler arası tekrar farkı`}
                  className={inputClasses}
                />
              </label>
              <button
                type="button"
                onClick={() => onChange(clusters.filter((_cluster, at) => at !== index))}
                aria-label={`${index + 1}. kümeyi sil`}
                className="col-span-2 flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs text-text-muted transition-colors hover:text-error sm:col-span-1 sm:w-10"
              >
                <TrashIcon className="h-4 w-4" />
                <span className="sm:sr-only">Kümeyi sil</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {free !== undefined ? (
        <button
          type="button"
          onClick={() => {
            const added = { fromSet: free, toSet: free + 1, rest: '15', step: '' }
            onChange([...clusters, added])
          }}
          className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-dashed border-border-strong px-3 text-xs font-semibold uppercase tracking-wide text-text-secondary transition-colors hover:border-primary hover:text-primary"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          Küme ekle
        </button>
      ) : sets < 2 ? (
        <p className="mt-2 text-xs text-text-muted">Küme için en az 2 set gerekir.</p>
      ) : null}
    </div>
  )
}

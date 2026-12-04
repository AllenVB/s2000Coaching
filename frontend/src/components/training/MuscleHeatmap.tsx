import { lazy, Suspense, useMemo, useState } from 'react'

import { haptic } from '@/lib/haptics'
import { HEAT_COLORS, heatLevel, muscleLabel, rankedMuscles, type Muscle, type MuscleLoad } from '@/lib/muscleMap'

/** three.js is large: it is fetched only when a muscle map is first shown. */
const Body3D = lazy(() => import('@/components/training/Body3D'))

const IDLE_SWATCH = '#7a716a'

/**
 * A body in 3D with each muscle coloured by how hard it was worked: green for the least through olive, yellow and
 * orange to red for the most, grey for not at all. Beside it the muscles in order with their set counts; picking one
 * there or on the body names it and turns the body to it.
 */
export function MuscleHeatmap({ load, unit = 'set' }: { load: MuscleLoad; unit?: string }) {
  const ranked = useMemo(() => rankedMuscles(load), [load])
  const max = ranked[0]?.sets ?? 0
  const colors = useMemo(() => {
    const byMuscle: Partial<Record<Muscle, string>> = {}
    for (const { muscle, sets } of ranked) byMuscle[muscle] = HEAT_COLORS[heatLevel(sets, max) - 1]
    return byMuscle
  }, [ranked, max])
  const [selected, setSelected] = useState<Muscle | null>(null)
  const [facing, setFacing] = useState<{ side: 'front' | 'back'; at: number }>({ side: 'front', at: 0 })
  const select = (muscle: Muscle | null) => {
    setSelected(muscle)
    if (muscle) haptic('select')
  }
  const selectedSets = selected ? (ranked.find((row) => row.muscle === selected)?.sets ?? 0) : 0

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start">
      <div>
        <Suspense fallback={<div className="h-[420px] animate-pulse rounded-2xl bg-surface-elevated sm:h-[480px]" />}>
          <Body3D colors={colors} selected={selected} onSelect={select} facing={facing} />
        </Suspense>
        <div className="mt-3 flex items-center justify-center gap-2">
          {(
            [
              { side: 'front', label: 'Ön' },
              { side: 'back', label: 'Arka' },
            ] as const
          ).map(({ side, label }) => (
            <button
              key={side}
              type="button"
              onClick={() => setFacing((current) => ({ side, at: current.at + 1 }))}
              className="min-h-10 rounded-full border border-border px-4 text-xs font-semibold uppercase tracking-wide text-text-secondary transition-colors hover:border-primary hover:text-primary"
            >
              {label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-center text-xs text-text-muted">Yana sürükleyerek çevir · iki parmakla yakınlaştır · kasa dokun</p>
      </div>

      <div className="min-w-0 space-y-4">
        <p aria-live="polite" className="min-h-11 rounded-xl border border-border bg-surface-elevated px-4 py-3 text-sm">
          {selected ? (
            <>
              <span className="font-semibold text-text-primary">{muscleLabel(selected)}</span>
              <span className="text-text-secondary">
                {' · '}
                {selectedSets > 0 ? `${selectedSets.toLocaleString('tr-TR')} ${unit}` : 'bu dönemde çalışılmadı'}
              </span>
            </>
          ) : (
            <span className="text-text-muted">Bir kasa dokun ya da listeden seç.</span>
          )}
        </p>

        <Legend />

        {ranked.length > 0 ? (
          <ul className="space-y-1">
            {ranked.map(({ muscle, sets }) => {
              const level = heatLevel(sets, max)
              return (
                <li key={muscle}>
                  <button
                    type="button"
                    onClick={() => select(selected === muscle ? null : muscle)}
                    aria-pressed={selected === muscle}
                    className={`flex min-h-10 w-full items-center gap-3 rounded-lg px-2 text-left text-xs transition-colors ${
                      selected === muscle ? 'bg-surface-high' : 'hover:bg-surface-elevated'
                    }`}
                  >
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: HEAT_COLORS[level - 1] }} />
                    <span className="w-28 shrink-0 truncate font-semibold text-text-primary">{muscleLabel(muscle)}</span>
                    <span className="h-1.5 min-w-0 flex-1 basis-0 overflow-hidden rounded-full bg-surface-high">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${Math.max(6, (sets / max) * 100)}%`, background: HEAT_COLORS[level - 1] }}
                      />
                    </span>
                    <span className="w-14 shrink-0 text-right tabular-nums text-text-secondary">
                      {sets.toLocaleString('tr-TR')} {unit}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : null}
      </div>
    </div>
  )
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-text-muted">
      <span className="flex items-center gap-2">
        Az
        <span className="flex overflow-hidden rounded-full">
          {HEAT_COLORS.map((color) => (
            <span key={color} className="h-2.5 w-5" style={{ background: color }} />
          ))}
        </span>
        Çok
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: IDLE_SWATCH }} />
        Çalışılmadı
      </span>
    </div>
  )
}

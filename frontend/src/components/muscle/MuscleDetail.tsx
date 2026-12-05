import { formatDate } from '@/lib/date'
import { setsText } from '@/lib/muscleHeat'
import { WEEKLY_TARGETS, exercisesFor, sinceText, zoneAdvice, zoneColor, zoneLabel, zoneOf } from '@/lib/muscleVolume'
import type { MuscleContribution, MuscleWeeks } from '@/types/muscleLoad'
import { muscleLabel, type Exercise, type Muscle } from '@/types/training'

/**
 * What shows after picking a muscle: its sets against the weekly range, when it was last worked, the exercises behind
 * it, its last weeks, and (for the member) catalogue exercises that work it.
 */
export function MuscleDetail({
  muscle,
  sets,
  weeklySets,
  windowLabel,
  lastTrained,
  today,
  exercises,
  weeks,
  catalogue,
  onClose,
}: {
  muscle: Muscle
  /** Effective sets in the chosen window. */
  sets: number
  /** The same as a weekly figure (the window's weekly average for 30 days). */
  weeklySets: number
  windowLabel: string
  lastTrained?: string | null
  today: string
  exercises?: MuscleContribution[]
  weeks?: MuscleWeeks['weeks']
  /** The member's catalogue, for suggestions; left out for the coach. */
  catalogue?: readonly Exercise[]
  onClose: () => void
}) {
  const zone = zoneOf(muscle, weeklySets)
  const since = sinceText(lastTrained, today)
  const suggestions = catalogue ? exercisesFor(muscle, catalogue) : []

  return (
    <section aria-label={`${muscleLabel(muscle)} ayrıntısı`} className="space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: zoneColor(zone) }} />
        <h2 className="min-w-0 flex-1 basis-0 truncate text-lg font-extrabold text-text-primary">{muscleLabel(muscle)}</h2>
        <span className="text-xs font-bold" style={{ color: zoneColor(zone) }}>
          {zoneLabel(zone)}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Ayrıntıyı kapat"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border text-text-secondary hover:text-text-primary"
        >
          ×
        </button>
      </div>

      <div className="space-y-2">
        <p className="text-sm text-text-secondary">
          <span className="text-xl font-extrabold text-text-primary">{setsText(sets)}</span> etkili set · {windowLabel}
          {sets > 0 && weeklySets !== sets ? ` (haftada ~${setsText(Math.round(weeklySets * 10) / 10)})` : ''}
        </p>
        <TargetBar muscle={muscle} weeklySets={weeklySets} />
        <p className="text-xs leading-relaxed text-text-secondary">{zoneAdvice(muscle, weeklySets)}</p>
        {since ? (
          <p className="text-xs leading-relaxed text-text-secondary">
            Son çalışma: {since.text}
            {lastTrained ? ` (${formatDate(lastTrained)})` : ''}
            {since.recent ? ' · 48 saatten yeni; ağır bir seans öncesi toparlanmaya zaman tanımak iyi olur' : ''}
          </p>
        ) : null}
      </div>

      {exercises && exercises.length > 0 ? (
        <div>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-text-secondary">Hangi hareketlerden</h3>
          <ul className="space-y-1.5">
            {exercises.map((entry) => (
              <li key={entry.exerciseId} className="flex items-baseline gap-3 text-xs">
                <span className="min-w-0 flex-1 basis-0 truncate font-semibold text-text-primary">{entry.name}</span>
                <span className="shrink-0 text-text-secondary">
                  {entry.sets} set · %{entry.share} → {setsText(entry.effectiveSets)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {weeks && weeks.length > 0 ? <WeekBars muscle={muscle} weeks={weeks} /> : null}

      {suggestions.length > 0 ? (
        <div>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-text-secondary">{muscleLabel(muscle)} için hareketler</h3>
          <ul className="space-y-1.5">
            {suggestions.map((item) => (
              <li key={item.exercise.id} className="flex items-baseline gap-3 text-xs">
                <span className="min-w-0 flex-1 basis-0 truncate font-semibold text-text-primary">{item.exercise.name}</span>
                <span className="shrink-0 text-text-secondary">
                  %{item.share}
                  {item.focus ? ' · odak' : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  )
}

/** The weekly range as a band on a 0…(max × 1.5) scale, with a marker at this week's sets. */
function TargetBar({ muscle, weeklySets }: { muscle: Muscle; weeklySets: number }) {
  const { min, max } = WEEKLY_TARGETS[muscle]
  const scale = max * 1.5
  const at = (value: number) => `${Math.min(100, (value / scale) * 100)}%`
  return (
    <div>
      <div className="relative h-2.5 overflow-hidden rounded-full bg-surface-high" role="img" aria-label={`Hedef ${min}–${max} set, şu an ${setsText(Math.round(weeklySets * 10) / 10)}`}>
        <span className="absolute inset-y-0 bg-success/35" style={{ left: at(min), width: at(max - min) }} />
        <span
          className="absolute inset-y-0 w-1 -translate-x-1/2 rounded-sm"
          style={{ left: at(weeklySets), background: zoneColor(zoneOf(muscle, weeklySets)) }}
        />
      </div>
      <div className="mt-1 flex justify-between text-xs text-text-muted">
        <span>0</span>
        <span>
          Hedef {min}–{max} set/hafta
        </span>
      </div>
    </div>
  )
}

/** One bar per week, the weekly range shaded behind them; the current week (last) counts so far. */
function WeekBars({ muscle, weeks }: { muscle: Muscle; weeks: MuscleWeeks['weeks'] }) {
  const { min, max } = WEEKLY_TARGETS[muscle]
  const values = weeks.map((week) => week.sets[muscle] ?? 0)
  const top = Math.max(max * 1.2, ...values)
  const percent = (value: number) => `${(value / top) * 100}%`
  return (
    <div>
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-text-secondary">Son {weeks.length} hafta</h3>
      <div
        className="relative flex h-20 items-end gap-1 border-b border-border"
        role="img"
        aria-label={`Son ${weeks.length} haftada ${muscleLabel(muscle)} setleri: ${values.map((value) => setsText(value)).join(', ')}`}
      >
        <span className="absolute inset-x-0 bg-success/15" style={{ bottom: percent(min), height: `${((max - min) / top) * 100}%` }} />
        {values.map((value, index) => (
          <span key={weeks[index].from} className="relative flex h-full min-w-0 flex-1 basis-0 items-end">
            <span
              className="block w-full rounded-t"
              style={{
                height: value > 0 ? `max(3px, ${percent(value)})` : 0,
                background: zoneColor(zoneOf(muscle, value)),
                opacity: index === values.length - 1 ? 0.6 : 1,
              }}
            />
          </span>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-text-muted">
        <span>{formatDate(weeks[0].from)}</span>
        <span>bu hafta {setsText(values[values.length - 1])} set</span>
      </div>
    </div>
  )
}

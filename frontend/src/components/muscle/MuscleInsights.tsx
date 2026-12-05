import { lazy, Suspense, useMemo, useState } from 'react'

import { useMemberMuscleLoad, useMemberMuscleWeeks, useMyExercises, useMyMuscleLoad, useMyMuscleWeeks } from '@/api/trainingApi'
import { BalanceCard } from '@/components/muscle/BalanceCard'
import { MuscleDetail } from '@/components/muscle/MuscleDetail'
import { Chip, ChipStrip } from '@/components/ui/ChipStrip'
import { haptic } from '@/lib/haptics'
import { bodyRegions, muscleOfRegion, regionColors } from '@/lib/muscleBody'
import { LOAD_STOPS, loadColor, loadRatios, setsText } from '@/lib/muscleHeat'
import {
  MUSCLE_TONE,
  NO_EXTRA_BENEFIT,
  ZONES,
  perWeek,
  weekSummary,
  zoneColor,
  zoneLabel,
  zoneOf,
} from '@/lib/muscleVolume'
import { todayIso, formatDate } from '@/lib/date'
import type { MuscleLoad, MuscleWeeks } from '@/types/muscleLoad'
import { muscleLabel, type Exercise, type Muscle } from '@/types/training'

/** three.js is large: it is fetched only when a muscle map is first shown. */
const Body3D = lazy(() => import('@/components/training/Body3D'))

type Window = 7 | 30
type Mode = 'hedef' | 'isi'

const WEEKS = 8

/** What the map needs of a load query: the answer, and the state of asking for it. */
interface LoadQuery {
  data: MuscleLoad | undefined
  isLoading: boolean
  isError: boolean
  error: Error | null
}

/** The member's own muscle map (the member area has its own session, so the data is fetched here). */
export function MyMuscleInsights() {
  const [window, setWindow] = useState<Window>(7)
  const load = useMyMuscleLoad(window)
  const weeks = useMyMuscleWeeks(WEEKS)
  const catalogue = useMyExercises()
  return <MuscleInsights window={window} onWindow={setWindow} load={load} weeks={weeks.data?.weeks} catalogue={catalogue.data} />
}

/** A student's muscle map, for the coach. */
export function StudentMuscleInsights({ memberId }: { memberId: string }) {
  const [window, setWindow] = useState<Window>(7)
  const load = useMemberMuscleLoad(memberId, window)
  const weeks = useMemberMuscleWeeks(memberId, WEEKS)
  return <MuscleInsights window={window} onWindow={setWindow} load={load} weeks={weeks.data?.weeks} coach />
}

/**
 * The muscle map with everything around it, as in the app: the 3D figure coloured by where each muscle's weekly
 * effective sets fall against its target range (or, in "Isı", by load relative to the hardest-worked muscle), the
 * picked muscle's detail, a summary, balance and how it is counted.
 */
function MuscleInsights({
  window,
  onWindow: setWindow,
  load,
  weeks,
  catalogue,
  coach = false,
}: {
  window: Window
  onWindow: (window: Window) => void
  load: LoadQuery
  weeks: MuscleWeeks['weeks'] | undefined
  catalogue?: readonly Exercise[]
  coach?: boolean
}) {
  const [mode, setMode] = useState<Mode>('hedef')
  const [selected, setSelected] = useState<Muscle | null>(null)
  const [facing, setFacing] = useState<{ side: 'front' | 'back'; at: number }>({ side: 'front', at: 0 })
  const [explain, setExplain] = useState(false)
  const today = todayIso()

  const data = load.data
  const entryOf = (muscle: Muscle) => data?.muscles.find((entry) => entry.muscle === muscle)
  const setsOf = (muscle: Muscle) => entryOf(muscle)?.sets ?? 0
  const weeklyOf = (muscle: Muscle) => perWeek(setsOf(muscle), window)

  const colors = useMemo(() => {
    const ratios = loadRatios(data)
    const byMuscle = new Map<Muscle, string>()
    for (const entry of data?.muscles ?? []) {
      if (entry.sets <= 0) continue
      byMuscle.set(entry.muscle, mode === 'isi' ? loadColor(ratios.get(entry.muscle) ?? null) : zoneColor(zoneOf(entry.muscle, perWeek(entry.sets, window))))
    }
    return regionColors(byMuscle)
  }, [data, mode, window])

  const pick = (muscle: Muscle | null) => {
    setSelected(muscle)
    if (muscle) haptic('select')
  }

  const summary = data ? weekSummary(weeklyOf) : null
  const windowLabel = window === 7 ? 'son 7 gün' : 'son 30 gün'
  const you = coach ? 'Öğrencinin' : 'Senin'

  return (
    <section aria-labelledby="kas-haritasi" className="space-y-4">
      <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <h2 id="kas-haritasi" className="mb-1 text-sm font-bold uppercase tracking-wider text-text-primary">
          Kas Haritası
        </h2>
        <p className="mb-4 text-xs leading-relaxed text-text-secondary">
          {you} kaslarının haftalık etkili seti, her kasın hedef aralığına göre renklenir. Kasa dokun, ayrıntısını gör.
        </p>

        <ChipStrip label="Dönem" className="mb-2">
          <Chip selected={window === 7} onClick={() => setWindow(7)}>
            Son 7 gün
          </Chip>
          <Chip selected={window === 30} onClick={() => setWindow(30)}>
            Son 30 gün
          </Chip>
        </ChipStrip>
        <ChipStrip label="Görünüm" className="mb-4">
          <Chip selected={mode === 'hedef'} onClick={() => setMode('hedef')}>
            Haftalık hedef
          </Chip>
          <Chip selected={mode === 'isi'} onClick={() => setMode('isi')}>
            Isı
          </Chip>
        </ChipStrip>

        <Suspense fallback={<div className="h-[420px] animate-pulse rounded-2xl bg-surface-elevated sm:h-[480px]" />}>
          <Body3D
            colors={colors}
            selected={selected ? bodyRegions(selected)[0] : null}
            onSelect={(region) => pick(region ? muscleOfRegion(region) : null)}
            facing={facing}
          />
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

        {mode === 'hedef' ? <ZoneLegend monthly={window === 30} /> : <HeatLegend />}

        {load.isLoading ? <div className="mt-4 h-10 animate-pulse rounded-xl bg-surface-elevated" /> : null}
        {load.isError ? <p className="mt-4 text-xs text-error">Kas haritası yüklenemedi: {load.error?.message}</p> : null}
      </div>

      {selected && data ? (
        <MuscleDetail
          muscle={selected}
          sets={setsOf(selected)}
          weeklySets={weeklyOf(selected)}
          windowLabel={windowLabel}
          lastTrained={entryOf(selected)?.lastTrained}
          today={today}
          exercises={entryOf(selected)?.exercises}
          weeks={weeks}
          catalogue={coach ? undefined : catalogue}
          onClose={() => setSelected(null)}
        />
      ) : null}

      {data && summary ? (
        <div className="space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">Özet</h2>
          <p className="text-xs leading-relaxed text-text-secondary">
            {data.workouts > 0
              ? `${formatDate(data.from)} – ${formatDate(data.to)} · ${data.workouts} antrenman${window === 30 ? ' · haftalık ortalamayla' : ''}`
              : `Bu dönemde kayıtlı antrenman yok. ${coach ? 'Öğrenci' : 'Sen'} antrenman kaydettikçe kaslar renklenir.`}
          </p>
          {data.workouts > 0 ? (
            <>
              <dl className="grid grid-cols-4 gap-2 text-center">
                {(['target', 'maintain', 'low', 'high'] as const).map((zone) => (
                  <div key={zone} className="min-w-0 rounded-xl border border-border bg-surface-elevated px-1 py-3">
                    <dd className="font-display text-xl font-extrabold" style={{ color: zoneColor(zone) }}>
                      {summary.counts[zone]}
                    </dd>
                    <dt className="mt-0.5 text-xs text-text-muted">{zoneLabel(zone)}</dt>
                  </div>
                ))}
              </dl>
              {summary.behind.length > 0 ? (
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-text-secondary">En çok geride kalan</h3>
                  <ul className="space-y-1">
                    {summary.behind.map((row) => (
                      <MuscleRow key={row.muscle} muscle={row.muscle} weekly={row.sets} onPick={pick} />
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-xs text-success">Bütün kaslar en azından hedefin alt sınırında.</p>
              )}
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-text-secondary">En çok çalışan</h3>
                <ul className="space-y-1">
                  {data.muscles
                    .filter((entry) => entry.sets > 0)
                    .slice(0, 3)
                    .map((entry) => (
                      <MuscleRow key={entry.muscle} muscle={entry.muscle} weekly={perWeek(entry.sets, window)} onPick={pick} />
                    ))}
                </ul>
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      {data && data.workouts > 0 ? <BalanceCard sets={setsOf} /> : null}

      <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <button
          type="button"
          aria-expanded={explain}
          onClick={() => setExplain(!explain)}
          className="flex min-h-10 w-full items-center justify-between gap-3 text-left text-sm font-bold text-text-primary"
        >
          Nasıl hesaplanıyor?
          <span aria-hidden="true">{explain ? '−' : '+'}</span>
        </button>
        {explain ? (
          <div className="mt-3 space-y-3 text-xs leading-relaxed text-text-secondary">
            <p>
              Her hareketin kasları yüzdeyle tanımlıdır (ör. bench press: göğüs %60, ön omuz %20, triceps %20). Her set, en
              yüksek paylı kasa 1 set, diğerlerine payı oranında yazılır; bench'in 1 seti göğüse 1, triceps'e üçte bir set
              eder. Isınma setleri sayılmaz. Bu "kesirli set" sayımı, hacim ile kas gelişimi arasındaki ilişkiyi en iyi
              açıklayan yöntemlerden biridir.
            </p>
            <p>
              Hedef aralıkları (çoğu kas için haftada 10–20 etkili set) araştırmalardaki ortalamalardan gelen başlangıç
              değerleridir; herkes farklı yanıt verir. Haftada yaklaşık {NO_EXTRA_BENEFIT} setin üstünde ek fayda görülmemiştir.
              Ön omuz, trapez ve ön kol gibi bileşik hareketlerin zaten çalıştırdığı kaslarda alt sınır daha düşüktür.
            </p>
            <p className="text-text-muted">
              Kaynaklar: Pelland ve ark. (2024), direnç antrenmanında doz-yanıt meta-regresyonu; Schoenfeld, Ogborn ve Krieger
              (2017), haftalık set sayısı ve kas hipertrofisi meta-analizi.
            </p>
          </div>
        ) : null}
      </div>
    </section>
  )
}

function MuscleRow({ muscle, weekly, onPick }: { muscle: Muscle; weekly: number; onPick: (muscle: Muscle) => void }) {
  const zone = zoneOf(muscle, weekly)
  return (
    <li>
      <button
        type="button"
        aria-label={`${muscleLabel(muscle)} ayrıntısı`}
        onClick={() => onPick(muscle)}
        className="flex min-h-10 w-full items-center gap-3 rounded-lg px-2 text-left text-xs transition-colors hover:bg-surface-elevated"
      >
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: zoneColor(zone) }} />
        <span className="min-w-0 flex-1 basis-0 truncate font-semibold text-text-primary">{muscleLabel(muscle)}</span>
        <span className="shrink-0 text-text-secondary">
          {weekly > 0 ? `${setsText(Math.round(weekly * 10) / 10)} set/hafta · ${zoneLabel(zone).toLocaleLowerCase('tr-TR')}` : 'çalışılmadı'}
        </span>
      </button>
    </li>
  )
}

function ZoneLegend({ monthly }: { monthly: boolean }) {
  return (
    <div className="mt-4 space-y-1">
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {ZONES.map((entry) => (
          <span key={entry.zone} className="flex items-center gap-1.5 text-xs text-text-muted">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: entry.color }} />
            {entry.label}
          </span>
        ))}
      </div>
      <p className="text-xs text-text-muted">
        Kas başına haftalık etkili set, kasın hedef aralığına göre{monthly ? ' (30 günün haftalık ortalaması)' : ''}.
      </p>
    </div>
  )
}

function HeatLegend() {
  return (
    <div className="mt-4 space-y-1.5">
      <div className="flex h-2 overflow-hidden rounded-full">
        {LOAD_STOPS.map((stop) => (
          <span key={stop.color} className="min-w-0 flex-1 basis-0" style={{ background: stop.color }} />
        ))}
      </div>
      <div className="flex justify-between text-xs text-text-muted">
        <span>Az</span>
        <span>Çok (en çok çalışan kasa göre)</span>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-text-muted">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: MUSCLE_TONE }} />
        Çalışılmadı
      </p>
    </div>
  )
}

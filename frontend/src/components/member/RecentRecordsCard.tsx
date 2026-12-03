import { Link, useSearchParams } from 'react-router-dom'

import { useMyIntake } from '@/api/intakeApi'
import { useMemberMealPhotos } from '@/api/mealPhotoApi'
import { useMyWorkoutLogs } from '@/api/trainingApi'
import { SectionTabs } from '@/components/ui/SectionTabs'
import { todayIso } from '@/lib/date'
import { recentNutrition, recentWorkouts, shortDay } from '@/lib/recentRecords'
import { formatAmount } from '@/lib/weeklyNutrition'

const TABS = [
  { value: 'antrenman', label: 'Antrenman' },
  { value: 'beslenme', label: 'Beslenme' },
] as const
type Tab = (typeof TABS)[number]['value']

/** The id the page jumps to from "Kayıtlarım" links. */
export const RECENT_RECORDS_ID = 'kayitlarim'

/**
 * "Son Kayıtlarım" on Ana Menü: what the member has entered lately. The last workouts and the last week's eating
 * (calories, water, meal photos), each with a link to where the full record is kept or entered. Only reads what they entered; nothing is stored here.
 */
export function RecentRecordsCard() {
  const [params, setParams] = useSearchParams()
  const fromUrl = params.get('kayit')
  const tab: Tab = TABS.some((item) => item.value === fromUrl) ? (fromUrl as Tab) : 'antrenman'
  const choose = (next: Tab) => {
    const copy = new URLSearchParams(params)
    copy.set('kayit', next)
    setParams(copy, { replace: true })
  }

  return (
    <section id={RECENT_RECORDS_ID} aria-labelledby="recent-records-title" className="mt-6 scroll-mt-24 rounded-2xl border border-border bg-surface p-5">
      <h2 id="recent-records-title" className="text-sm font-bold uppercase tracking-wider text-text-primary">
        Son Kayıtlarım
      </h2>
      <p className="mt-1 text-xs text-text-muted">Girdiklerin burada; tamamı Planlarım'da, Geçmiş verilerim'de.</p>
      <div className="mt-4">
        <SectionTabs label="Kayıt türü" tabs={[...TABS]} value={tab} onChange={choose} />
      </div>
      <div className="mt-1">
        {tab === 'antrenman' ? <Workouts /> : null}
        {tab === 'beslenme' ? <Nutrition /> : null}
      </div>
    </section>
  )
}

function SeeAll({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="mt-3 flex min-h-11 items-center justify-center rounded-xl border border-border text-xs font-semibold uppercase tracking-wide text-text-secondary transition-colors hover:border-primary/60 hover:text-primary"
    >
      {label} →
    </Link>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-surface-elevated px-4 py-5 text-center text-sm text-text-muted">{children}</p>
}

function Workouts() {
  const { data: logs, isLoading } = useMyWorkoutLogs()
  if (isLoading) return <div className="h-32 animate-pulse rounded-xl bg-surface-elevated" />
  const rows = recentWorkouts(logs ?? [])
  return (
    <>
      {rows.length === 0 ? (
        <Empty>Henüz antrenman kaydın yok. Antrenmanını bitirince tekrar ve kilolarını gir; burada görünür.</Empty>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-text-primary">{row.dayName}</p>
                <p className="text-xs text-text-muted">
                  {shortDay(row.date)} · {row.exercises} hareket · {row.sets} set
                </p>
              </div>
              {row.reaction ? (
                <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-sm" title="Koçunun tepkisi" aria-label={`Koçunun tepkisi: ${row.reaction}`}>
                  {row.reaction}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <SeeAll
        to={rows.length ? '/uye/planlarim?sekme=antrenman&gorunum=gecmis' : '/uye/planlarim?sekme=antrenman&gorunum=gir'}
        label={rows.length ? 'Tüm antrenmanlarım' : 'Antrenman gir'}
      />
    </>
  )
}

function Nutrition() {
  const { data: intakes, isLoading } = useMyIntake()
  const meals = useMemberMealPhotos()
  if (isLoading || meals.isLoading) return <div className="h-32 animate-pulse rounded-xl bg-surface-elevated" />
  const rows = recentNutrition(todayIso(), intakes ?? [], (meals.photos ?? []).map((photo) => photo.eatenOn))
  return (
    <>
      {rows.length === 0 ? (
        <Empty>Son 7 günde beslenme kaydın yok. Öğünlerinin fotoğrafını ya da günün kalorisini gir; burada görünür.</Empty>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => (
            <li key={row.date} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-text-primary">{shortDay(row.date)}</p>
                <p className="text-xs text-text-muted">
                  {[
                    row.waterLiters != null ? `${formatAmount(row.waterLiters)} L su` : null,
                    row.meals > 0 ? `${row.meals} öğün fotoğrafı` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Yalnızca kalori'}
                </p>
              </div>
              <p className="text-right text-sm font-bold text-text-primary">
                {row.calories != null ? `${formatAmount(row.calories)} kcal` : <span className="text-xs font-medium text-text-muted">kalori yok</span>}
              </p>
            </li>
          ))}
        </ul>
      )}
      <SeeAll
        to={rows.length ? '/uye/planlarim?sekme=beslenme&gorunum=gecmis' : '/uye/planlarim?sekme=beslenme&gorunum=gir'}
        label={rows.length ? 'Tüm beslenme kayıtlarım' : 'Beslenme gir'}
      />
    </>
  )
}

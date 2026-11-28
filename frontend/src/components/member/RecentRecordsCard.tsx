import { Link, useSearchParams } from 'react-router-dom'

import { useMyIntake } from '@/api/intakeApi'
import { useMemberMealPhotos } from '@/api/mealPhotoApi'
import { useMyMoods } from '@/api/moodApi'
import { useMyWorkoutLogs } from '@/api/trainingApi'
import { SectionTabs } from '@/components/ui/SectionTabs'
import { todayIso } from '@/lib/date'
import { lastDays, moodAverage, recentNutrition, recentWorkouts, shortDay } from '@/lib/recentRecords'
import { formatAmount } from '@/lib/weeklyNutrition'
import { faceOf, MOOD_SCORES } from '@/types/mood'

const TABS = [
  { value: 'antrenman', label: 'Antrenman' },
  { value: 'beslenme', label: 'Beslenme' },
  { value: 'hissiyat', label: 'Hissiyat' },
] as const
type Tab = (typeof TABS)[number]['value']

/** The id the page jumps to from "Kayıtlarım" links. */
export const RECENT_RECORDS_ID = 'kayitlarim'

/**
 * "Son Kayıtlarım" on Planlarım: what the member has entered lately, a tap away from the plans it follows. The last
 * workouts, the last week's eating (calories, water, meal photos) and the last week's "bugün nasılsın" answers, each
 * with a link to where the full record is kept or entered. Only reads what they entered; nothing is stored here.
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
      <p className="mt-1 text-xs text-text-muted">Girdiklerin burada; tamamı Verilerim'de.</p>
      <div className="mt-4">
        <SectionTabs label="Kayıt türü" tabs={[...TABS]} value={tab} onChange={choose} />
      </div>
      <div className="mt-1">
        {tab === 'antrenman' ? <Workouts /> : null}
        {tab === 'beslenme' ? <Nutrition /> : null}
        {tab === 'hissiyat' ? <Moods /> : null}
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
      <SeeAll to="/uye/gunluk?sekme=antrenman" label={rows.length ? 'Tüm antrenmanlarım' : 'Antrenman gir'} />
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
      <SeeAll to="/uye/gunluk?sekme=beslenme" label={rows.length ? 'Tüm beslenme kayıtlarım' : 'Beslenme gir'} />
    </>
  )
}

function Moods() {
  const { data: moods, isLoading } = useMyMoods()
  if (isLoading) return <div className="h-32 animate-pulse rounded-xl bg-surface-elevated" />
  const today = todayIso()
  const week = lastDays(today, 7).reverse()
  const previous = lastDays(today, 14).slice(7)
  const byDay = new Map((moods ?? []).map((mood) => [mood.day, mood]))
  const answered = week.some((day) => byDay.has(day))

  if (!answered) {
    return <Empty>Son 7 günde "Bugün nasılsın?" cevabın yok. Sayfanın üstünden 10 saniyede gir; haftan burada görünür.</Empty>
  }

  return (
    <div className="pt-2">
      <table className="w-full table-fixed text-center">
        <caption className="sr-only">Son 7 günün enerji, uyku ve motivasyonu</caption>
        <thead>
          <tr className="text-xs text-text-muted">
            <th scope="col" className="w-[5.5rem] pb-2 text-left font-medium" />
            {/* The day of the month: unambiguous where one-letter weekdays are not (P is Pazartesi and Perşembe). */}
            {week.map((day) => (
              <th key={day} scope="col" aria-label={shortDay(day)} className={`pb-2 font-semibold tabular-nums ${day === today ? 'text-primary' : ''}`}>
                {Number(day.slice(8))}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {MOOD_SCORES.map(({ key, label }) => (
            <tr key={key}>
              <th scope="row" className="py-1.5 text-left text-xs font-semibold text-text-secondary">
                {label}
              </th>
              {week.map((day) => {
                const mood = byDay.get(day)
                return (
                  <td key={day} className="py-1.5 text-lg leading-none" aria-label={mood ? `${shortDay(day)}: ${mood[key]}/5` : `${shortDay(day)}: cevap yok`}>
                    {mood ? faceOf(mood[key]) : <span className="text-xs text-text-muted">·</span>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-4 grid grid-cols-3 gap-2">
        {MOOD_SCORES.map(({ key, label }) => {
          const now = moodAverage(moods ?? [], week, key)
          const before = moodAverage(moods ?? [], previous, key)
          const trend = now == null || before == null ? null : now - before
          return (
            <li key={key} className="rounded-xl bg-surface-elevated px-2 py-2.5 text-center">
              <p className="text-xs text-text-muted">{label}</p>
              <p className="mt-0.5 text-lg leading-none">{now != null ? faceOf(Math.round(now)) : '·'}</p>
              <p className="mt-1 text-xs font-semibold text-text-secondary">
                {now != null ? now.toFixed(1).replace('.', ',') : '—'}
                {trend != null && Math.abs(trend) >= 0.5 ? (
                  <span className={trend > 0 ? 'text-success' : 'text-warning'}> {trend > 0 ? '↑' : '↓'}</span>
                ) : null}
              </p>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-center text-xs text-text-muted">7 günlük ortalama; ok, önceki haftaya göre değişimi gösterir.</p>
    </div>
  )
}

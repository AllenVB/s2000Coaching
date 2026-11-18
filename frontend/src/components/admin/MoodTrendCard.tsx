import { useMemberMoods } from '@/api/moodApi'
import { todayIso } from '@/lib/date'
import { averageOf, faceOf, MOOD_SCORES, type DailyMood } from '@/types/mood'

const DAYS = 14

/** `YYYY-MM-DD` shifted by whole days, computed on the calendar date alone so no time zone gets in the way. */
function shift(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const CELL: Record<number, string> = {
  1: 'bg-error/25',
  2: 'bg-warning/25',
  3: 'bg-surface-elevated',
  4: 'bg-success/15',
  5: 'bg-success/30',
}

function one(value: number | null): string {
  return value == null ? '—' : value.toFixed(1).replace('.', ',')
}

/**
 * The student's "bugün nasılsın" answers for the last two weeks: one row per question, one square per day (a gap where
 * they did not answer), and this week's average beside last week's. A falling or low stretch also shows in "Dikkat".
 */
export function MoodTrendCard({ memberId }: { memberId: string }) {
  const { data: moods, isLoading, isError } = useMemberMoods(memberId)
  const today = todayIso()
  const days = Array.from({ length: DAYS }, (_, index) => shift(today, index - DAYS + 1))
  const byDay = new Map((moods ?? []).map((mood) => [mood.day, mood]))
  const thisWeek: DailyMood[] = days.slice(7).flatMap((day) => (byDay.has(day) ? [byDay.get(day)!] : []))
  const lastWeek: DailyMood[] = days.slice(0, 7).flatMap((day) => (byDay.has(day) ? [byDay.get(day)!] : []))

  return (
    <section className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 lg:col-span-2" aria-label="Günlük durum">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">Günlük durum</h2>
        <span className="text-xs text-text-muted">Son {DAYS} gün · {thisWeek.length + lastWeek.length} cevap</span>
      </div>
      {isLoading ? <p className="text-sm text-text-muted">Yükleniyor…</p> : null}
      {isError ? <p className="text-sm text-error">Yüklenemedi.</p> : null}
      {moods && thisWeek.length + lastWeek.length === 0 ? (
        <p className="text-sm text-text-muted">
          Son iki haftada "Bugün nasılsın?" sorusunu cevaplamadı. Soru öğrencinin Planlarım sayfasının üstünde.
        </p>
      ) : null}
      {moods && thisWeek.length + lastWeek.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] table-fixed border-separate border-spacing-1 text-center text-sm">
            <thead>
              <tr className="text-[0.65rem] text-text-muted">
                <th className="w-24" />
                {days.map((day) => (
                  <th key={day} className="font-normal" title={day}>
                    {Number(day.slice(8))}
                  </th>
                ))}
                <th className="w-20 pl-2 font-semibold">Önceki hf.</th>
                <th className="w-16 font-semibold">Bu hf.</th>
              </tr>
            </thead>
            <tbody>
              {MOOD_SCORES.map(({ key, label }) => {
                const before = averageOf(lastWeek, key)
                const now = averageOf(thisWeek, key)
                const falling = before != null && now != null && before - now >= 1
                return (
                  <tr key={key}>
                    <th scope="row" className="text-left text-xs font-medium text-text-secondary">
                      {label}
                    </th>
                    {days.map((day) => {
                      const mood = byDay.get(day)
                      return (
                        <td key={day} className={`h-8 rounded-md ${mood ? CELL[mood[key]] : 'border border-dashed border-border'}`} title={mood ? `${day}: ${mood[key]}/5` : `${day}: cevap yok`}>
                          {mood ? faceOf(mood[key]) : ''}
                        </td>
                      )
                    })}
                    <td className="pl-2 text-text-secondary">{one(before)}</td>
                    <td className={`font-semibold ${falling ? 'text-warning' : 'text-text-primary'}`}>
                      {one(now)}
                      {falling ? ' ↓' : ''}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  )
}

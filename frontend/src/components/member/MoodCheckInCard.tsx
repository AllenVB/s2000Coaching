import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { useMyMoods, useSaveTodayMood } from '@/api/moodApi'
import { RECENT_RECORDS_ID } from '@/components/member/RecentRecordsCard'
import { Button } from '@/components/ui/Button'
import { todayIso } from '@/lib/date'
import { faceOf, MOOD_FACES, MOOD_SCORES, type DailyMood, type MoodScore } from '@/types/mood'

type Answers = Partial<Record<MoodScore, number>>

/**
 * "Bugün nasılsın?": three taps (energy, sleep, motivation) once a day, for the coach to see a bad stretch before it
 * turns into a missed week. Once answered it folds to one line; "Değiştir" opens it again the same day.
 */
export function MoodCheckInCard() {
  const { data: moods, isLoading } = useMyMoods()
  const save = useSaveTodayMood()
  const today = moods?.find((mood) => mood.day === todayIso())
  const [editing, setEditing] = useState(false)
  const [answers, setAnswers] = useState<Answers>({})
  const [params, setParams] = useSearchParams()

  // "Haftam": the last seven days of answers, in Son Kayıtlarım further down the page.
  const showWeek = () => {
    const copy = new URLSearchParams(params)
    copy.set('kayit', 'hissiyat')
    setParams(copy, { replace: true })
    window.requestAnimationFrame(() =>
      document.getElementById(RECENT_RECORDS_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    )
  }

  if (isLoading || !moods) return null

  if (today && !editing) {
    return (
      <section aria-label="Bugün nasılsın" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface px-5 py-3">
        <p className="text-sm text-text-secondary">
          <span className="font-semibold text-text-primary">Bugün: </span>
          {MOOD_SCORES.map(({ key, label }) => (
            <span key={key} className="mr-3 whitespace-nowrap">
              {label} {faceOf(today[key])}
            </span>
          ))}
        </p>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={showWeek}
            className="inline-flex min-h-10 items-center text-xs font-semibold uppercase tracking-wide text-text-secondary hover:text-primary hover:underline"
          >
            Haftam
          </button>
          <button
            type="button"
            onClick={() => {
              setAnswers({ energy: today.energy, sleep: today.sleep, motivation: today.motivation })
              setEditing(true)
              save.reset()
            }}
            className="inline-flex min-h-10 items-center text-xs font-semibold uppercase tracking-wide text-primary hover:underline"
          >
            Değiştir
          </button>
        </div>
      </section>
    )
  }

  const complete = MOOD_SCORES.every(({ key }) => answers[key] != null)
  return (
    <section aria-label="Bugün nasılsın" className="mt-4 rounded-2xl border border-border bg-surface p-5">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">Bugün nasılsın?</h2>
      <p className="mt-1 text-xs text-text-muted">10 saniye: koçun kötü giden bir haftayı erkenden görür.</p>
      <div className="mt-3 space-y-2.5">
        {MOOD_SCORES.map(({ key, label }) => (
          <div key={key} role="group" aria-label={label} className="flex flex-wrap items-center justify-between gap-2">
            <span className="w-24 text-sm font-medium text-text-primary">{label}</span>
            <div className="flex gap-1.5">
              {MOOD_FACES.map((face) => (
                <button
                  key={face.value}
                  type="button"
                  aria-label={`${label}: ${face.label}`}
                  aria-pressed={answers[key] === face.value}
                  onClick={() => setAnswers((current) => ({ ...current, [key]: face.value }))}
                  className={`flex h-11 w-11 items-center justify-center rounded-full border text-xl transition-colors ${
                    answers[key] === face.value ? 'border-primary bg-primary/15' : 'border-border hover:border-primary/60'
                  }`}
                >
                  {face.face}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          type="button"
          size="sm"
          disabled={!complete || save.isPending}
          onClick={() =>
            save.mutate(answers as Omit<DailyMood, 'day'>, {
              onSuccess: () => setEditing(false),
            })
          }
        >
          {save.isPending ? 'Kaydediliyor…' : 'Kaydet'}
        </Button>
        {editing ? (
          <button type="button" onClick={() => setEditing(false)} className="min-h-10 text-xs font-semibold uppercase tracking-wide text-text-secondary">
            Vazgeç
          </button>
        ) : null}
        {save.isError ? <p className="text-xs text-error">Kaydedilemedi: {save.error.message}</p> : null}
      </div>
    </section>
  )
}

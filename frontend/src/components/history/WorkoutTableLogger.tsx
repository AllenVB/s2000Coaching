import { useMemo, useState } from 'react'

import { useSaveWorkoutLog } from '@/api/trainingApi'
import { Button } from '@/components/ui/Button'
import { inputClasses } from '@/components/ui/FormField'
import { formatDate, todayIso } from '@/lib/date'
import { haptic } from '@/lib/haptics'
import { previousSets, setText } from '@/lib/workoutStats'
import { SetTypeInfo } from '@/components/training/SetTypeInfo'
import { setSystemsSummary, setTypeName, setTypeShort, supersetLabels, type TrainingPlan, type WorkoutLog } from '@/types/training'

interface Cell {
  reps: string
  weightKg: string
}

/** The date `days` away from an ISO date, in the same form; worked in UTC so a clock change cannot move it. */
function shiftDay(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

/**
 * The member's workout table. The rows are the exercises of a day of the programme the coach assigned
 * and the columns its sets ("1.set", "2.set" …); the member only fills in the number of repetitions (and,
 * if they like, the weight) under each set. A past day is entered by choosing its date, and a date that
 * already has a session opens it to correct.
 */
export function WorkoutTableLogger({
  plan,
  logs,
  dayId,
  date,
  onChange,
}: {
  plan: TrainingPlan
  logs: WorkoutLog[]
  dayId: string
  date: string
  onChange: (next: { dayId: string; date: string }) => void
}) {
  const today = todayIso()
  const day = plan.days.find((candidate) => candidate.id === dayId) ?? plan.days[0]
  const existing = useMemo(
    () => (day ? logs.find((log) => log.dayId === day.id && log.performedOn === date) : undefined),
    [logs, day, date],
  )

  if (!day) {
    return null
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">Antrenman Kaydı</h2>
      <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
        Önce antrenmanı yaptığın tarihi, sonra o günün antrenmanını seç; her hareketin setlerine yaptığın tekrarı ve
        kaldırdığın kiloyu yaz. Kaydettiklerin aşağıda{' '}
        <strong className="text-text-primary">Geçmiş Verilerim</strong> bölümünde durur. Aynı tarih ve güne tekrar kaydedersen o kayıt güncellenir.
      </p>

      <ol className="mt-4 space-y-4">
        <li>
          <Step number={1} label="Hangi tarihte yaptın?" />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {[
              { label: 'Bugün', value: today },
              { label: 'Dün', value: shiftDay(today, -1) },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                aria-pressed={date === option.value}
                onClick={() => onChange({ dayId: day.id, date: option.value })}
                className={`h-11 rounded-full border px-4 text-xs font-semibold uppercase tracking-wide transition-colors ${
                  date === option.value
                    ? 'border-primary bg-primary/15 text-primary'
                    : 'border-border-strong text-text-secondary hover:border-primary/60 hover:text-text-primary'
                }`}
              >
                {option.label}
              </button>
            ))}
            <input
              type="date"
              value={date}
              max={today}
              aria-label="Antrenman tarihi"
              onChange={(event) => event.target.value && onChange({ dayId: day.id, date: event.target.value })}
              className={`${inputClasses} w-auto min-w-[160px] flex-1`}
            />
          </div>
        </li>
        <li>
          <Step number={2} label="Hangi antrenmanı yaptın?" />
          <select
            value={day.id}
            onChange={(event) => onChange({ dayId: event.target.value, date })}
            aria-label="Antrenman günü"
            className={`${inputClasses} mt-2`}
          >
            {plan.days.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name}
              </option>
            ))}
          </select>
        </li>
        <li>
          <Step number={3} label={`${formatDate(date)} · ${day.name}: tekrar ve kilo`} />
        </li>
      </ol>

      {existing ? (
        <p className="mt-3 text-xs text-warning">
          {formatDate(date)} tarihinde bu gün için kayıtlı bir antrenmanın var; değerler onunla dolu, kaydedersen
          güncellenir.
        </p>
      ) : null}

      {/* Keyed on the day and date, so another one starts from its own values (and saving keeps the form as it is). */}
      <LoggerTable key={`${day.id}|${date}`} day={day} date={date} existing={existing} logs={logs} />
    </section>
  )
}

type Last = ReturnType<typeof previousSets>

/** Last time's weight for the set in this position, written the Turkish way ("62,5"). */
function lastWeight(last: Last, index: number): string | null {
  const weight = last?.sets.find((set) => set.setNumber === index + 1)?.weightKg
  return weight != null ? weight.toLocaleString('tr-TR') : null
}

/**
 * "Geçen sefer · 18 Kas: 12 × 60 kg · 10 × 62,5 kg", and a button that writes those weights into the empty kg boxes,
 * so a member repeating or beating last week's loads does not type them all again. Nothing when there is no last time.
 */
function LastTime({ last, onCopy }: { last: Last; onCopy: (weights: (number | null)[]) => void }) {
  if (!last) {
    return null
  }
  const weights: (number | null)[] = []
  for (const set of last.sets) weights[set.setNumber - 1] = set.weightKg
  const hasWeights = last.sets.some((set) => set.weightKg != null)
  const when = new Date(`${last.performedOn}T12:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="text-xs text-text-muted">
        <span className="font-semibold text-text-secondary">Geçen sefer · {when}:</span> {last.sets.map(setText).join(' · ')}
      </p>
      {hasWeights ? (
        <button
          type="button"
          onClick={() => onCopy(weights)}
          className="inline-flex min-h-8 items-center text-xs font-semibold uppercase tracking-wide text-primary hover:underline"
        >
          Kiloları aktar
        </button>
      ) : null}
    </div>
  )
}

function Step({ number, label }: { number: number; label: string }) {
  return (
    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-canvas">
        {number}
      </span>
      {label}
    </p>
  )
}

function LoggerTable({
  day,
  date,
  existing,
  logs,
}: {
  day: TrainingPlan['days'][number]
  date: string
  existing: WorkoutLog | undefined
  logs: WorkoutLog[]
}) {
  const save = useSaveWorkoutLog()
  // What was done last time on each exercise, so the member knows the weight to beat (or to repeat).
  const previous = useMemo(
    () =>
      new Map(
        day.exercises.map((planExercise) => [
          planExercise.id,
          previousSets(logs, { planExerciseId: planExercise.id, name: planExercise.exercise.name }, date),
        ]),
      ),
    [day, logs, date],
  )

  const [cells, setCells] = useState<Record<string, Cell[]>>(() => {
    const seeded: Record<string, Cell[]> = {}
    day.exercises.forEach((planExercise) => {
      seeded[planExercise.id] = Array.from({ length: planExercise.setCount }, (_unused, index) => {
        const recorded = existing?.sets.find(
          (set) => set.planExerciseId === planExercise.id && set.setNumber === index + 1,
        )
        return {
          reps: recorded ? String(recorded.reps) : '',
          weightKg: recorded?.weightKg != null ? String(recorded.weightKg) : '',
        }
      })
    })
    return seeded
  })
  const [error, setError] = useState<string | null>(null)

  const change = (exerciseId: string, index: number, patch: Partial<Cell>) =>
    setCells((current) => ({
      ...current,
      [exerciseId]: current[exerciseId].map((cell, at) => (at === index ? { ...cell, ...patch } : cell)),
    }))

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    const sets = []
    for (const planExercise of day.exercises) {
      for (const [index, cell] of (cells[planExercise.id] ?? []).entries()) {
        // A set with no repetitions was not done; leave it out rather than storing a zero.
        if (cell.reps.trim() === '') {
          continue
        }
        const reps = Number(cell.reps)
        const weight = cell.weightKg.trim() === '' ? null : Number(cell.weightKg.replace(',', '.'))
        if (!Number.isInteger(reps) || reps < 0 || reps > 1000 || (weight !== null && !(weight >= 0 && weight <= 999))) {
          setError(`${planExercise.exercise.name} ${index + 1}. set için geçerli bir tekrar sayısı (ve kilo) yaz.`)
          haptic('warning')
          return
        }
        sets.push({ planExerciseId: planExercise.id, setNumber: index + 1, reps, weightKg: weight })
      }
    }
    if (sets.length === 0) {
      setError('En az bir setin tekrar sayısını yaz.')
      haptic('warning')
      return
    }
    save.mutate({ dayId: day.id, performedOn: date, note: existing?.note ?? null, sets })
  }

  const supersets = supersetLabels(day.exercises)

  if (day.exercises.length === 0) {
    return <p className="mt-4 text-sm italic text-text-muted">Bu güne henüz egzersiz eklenmedi.</p>
  }

  return (
    <form onSubmit={submit} noValidate className="mt-5">
      <ul className="divide-y divide-border">
        {day.exercises.map((planExercise) => {
          // The kind-and-weight line shows when any set has a kind or a weight percentage.
          const hasKinds =
            (planExercise.setTypes ?? []).some((kind) => setTypeShort(kind) !== '') ||
            (planExercise.setWeightPercents ?? []).some((percent) => percent != null)
          const superset = supersets.get(planExercise.id)
          const extras = setSystemsSummary(planExercise)
          return (
            <li key={planExercise.id} className="py-3 first:pt-0 last:pb-0">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                {superset ? (
                  <span className="rounded-md bg-primary/15 px-1.5 py-0.5 text-xs font-bold text-primary" title="Süper set">
                    {superset}
                  </span>
                ) : null}
                {planExercise.exercise.name}
              </h3>
              {extras ? <p className="mt-0.5 text-xs text-text-secondary">{extras}</p> : null}
              <LastTime
                last={previous.get(planExercise.id) ?? null}
                onCopy={(weights) =>
                  setCells((current) => ({
                    ...current,
                    [planExercise.id]: current[planExercise.id].map((cell, at) =>
                      cell.weightKg.trim() === '' && weights[at] != null
                        ? { ...cell, weightKg: String(weights[at]).replace('.', ',') }
                        : cell,
                    ),
                  }))
                }
              />
              {/* As many columns as fit: three sets side by side on a phone, wrapping rather than scrolling sideways.
                  The old table needed 150px for the name plus 92px a set, so a 390px phone showed two sets and a
                  320px one showed a single set; the rest was behind a scrollbar inside the card. The exercises are a
                  list with dividers, not cards inside the card: the extra frame cost the width for a third column. */}
              <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2">
                {Array.from({ length: planExercise.setCount }, (_unused, index) => {
                  const cell = cells[planExercise.id]?.[index]
                  if (!cell) {
                    return null
                  }
                  const target = planExercise.setReps?.[index] || planExercise.reps
                  return (
                    <div key={index}>
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-text-muted">{index + 1}. set</p>
                      {/* The kind the coach marked goes on a line of its own, kept (empty) under a working set too
                          when any set of the exercise has a kind, so the boxes of a row still line up. */}
                      {hasKinds ? (
                        <div className="mb-1 flex h-6 items-center gap-1">
                          <span
                            className={`truncate text-xs font-semibold capitalize ${
                              setTypeShort(planExercise.setTypes?.[index]) ? 'text-primary' : 'text-text-secondary'
                            }`}
                          >
                            {setTypeName(planExercise.setTypes?.[index])}
                          </span>
                          {planExercise.setWeightPercents?.[index] != null ? (
                            <span className="shrink-0 text-xs font-semibold text-text-muted">%{planExercise.setWeightPercents[index]}</span>
                          ) : null}
                          <SetTypeInfo type={planExercise.setTypes?.[index]} />
                        </div>
                      ) : null}
                      <UnitInput
                        unit="tekrar"
                        value={cell.reps}
                        onChange={(value) => change(planExercise.id, index, { reps: value })}
                        inputMode="numeric"
                        placeholder={target}
                        label={`${planExercise.exercise.name} ${index + 1}. set tekrar`}
                      />
                      <div className="mt-1">
                        <UnitInput
                          unit="kg"
                          value={cell.weightKg}
                          onChange={(value) => change(planExercise.id, index, { weightKg: value })}
                          inputMode="decimal"
                          placeholder={lastWeight(previous.get(planExercise.id) ?? null, index) ?? '—'}
                          label={`${planExercise.exercise.name} ${index + 1}. set kilo`}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-xs text-text-muted">
        Üstteki kutuya yaptığın tekrarı, alttakine kaldırdığın kiloyu yaz. Tekrardaki soluk sayı koçunun hedefi, kilodaki
        geçen seferki kilondur; boş bıraktığın set kaydedilmez.
      </p>

      {error ? (
        <p role="alert" className="mt-3 text-xs text-error">
          {error}
        </p>
      ) : null}
      {save.isError ? <p className="mt-3 text-xs text-error">Kaydedilemedi: {save.error.message}</p> : null}
      {save.isSuccess && 'queued' in save.data ? (
        <p className="mt-3 rounded-xl border border-warning/40 bg-warning/10 p-3.5 text-xs leading-relaxed text-warning">
          Bağlantı yok: antrenmanın telefonuna kaydedildi ve internet gelince otomatik gönderilecek.
        </p>
      ) : null}
      {save.isSuccess && !('queued' in save.data) ? (
        <p className="mt-3 text-xs text-success">Antrenmanın kaydedildi.</p>
      ) : null}

      {/* On a phone the button rides along at the bottom of the screen, just above the tab bar, while the member
          scrolls through the exercises: saving never needs a reach back up or a scroll down to the end. */}
      <div className="above-tab-bar sticky z-20 -mx-6 mt-4 bg-gradient-to-t from-surface from-60% to-transparent px-6 pb-2 pt-5 lg:static lg:mx-0 lg:bg-none lg:p-0">
        <Button type="submit" size="lg" className="w-full lg:w-auto" disabled={save.isPending}>
          {save.isPending ? 'Kaydediliyor…' : existing ? 'Güncelle' : 'Kaydet'}
        </Button>
      </div>
    </form>
  )
}

/**
 * "İleri" on the phone's keyboard (Enter) moves to the next box of the table — reps, then that set's kg, then the next
 * set — instead of submitting the form half-filled. After the last box the keyboard simply closes.
 */
function focusNextOnEnter(event: React.KeyboardEvent<HTMLInputElement>) {
  if (event.key !== 'Enter') return
  event.preventDefault()
  const boxes = Array.from(event.currentTarget.form?.querySelectorAll<HTMLInputElement>('input[inputmode]') ?? [])
  const next = boxes[boxes.indexOf(event.currentTarget) + 1]
  if (next) next.focus()
  else event.currentTarget.blur()
}

/**
 * One number box with its unit written inside it. The two boxes of a set used to differ — a 40px one for the
 * repetitions and a 32px, paler one for the weight — which made the weight, the number a coach coaches from,
 * the smaller and fainter target. They are the same size now, and the unit sits in the box (rather than in a
 * placeholder, which vanishes as soon as something is typed) so that "which one is this" never has to be guessed.
 */
function UnitInput({
  unit,
  value,
  onChange,
  inputMode,
  placeholder,
  label,
}: {
  unit: string
  value: string
  onChange: (value: string) => void
  inputMode: 'numeric' | 'decimal'
  placeholder: string
  label: string
}) {
  return (
    // The box shows the focus (a coloured border and ring all round, unit included). The field inside must not draw
    // its own: the site-wide focus outline sat 2px outside the narrow field, cut across the digits and ended short of
    // the unit, a second orange frame half over the first.
    <div className="flex h-11 items-center rounded-lg border border-border bg-surface transition-colors focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        type="text"
        inputMode={inputMode}
        autoComplete="off"
        enterKeyHint="next"
        onKeyDown={focusNextOnEnter}
        placeholder={placeholder}
        aria-label={label}
        className="h-full min-w-0 flex-1 rounded-lg bg-transparent px-1.5 text-center text-sm text-text-primary outline-none placeholder:text-xs focus-visible:outline-none"
      />
      <span aria-hidden="true" className="pr-1.5 text-xs text-text-muted">
        {unit}
      </span>
    </div>
  )
}

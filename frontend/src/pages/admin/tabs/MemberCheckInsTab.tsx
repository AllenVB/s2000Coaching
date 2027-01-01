import { useState } from 'react'

import { useMemberActivity } from '@/api/activityApi'
import { useMemberCheckIns, useReplyToCheckIn } from '@/api/checkInApi'
import { useMemberIntake } from '@/api/intakeApi'
import { useMemberMeasurements } from '@/api/measurementsApi'
import { useMemberPlans, useMemberWorkoutLogs } from '@/api/trainingApi'
import { CheckInSummary } from '@/components/member/CheckInSummary'
import { Button } from '@/components/ui/Button'
import { textareaClasses } from '@/components/ui/FormField'
import { monthAverages } from '@/lib/checkInAverages'
import { formatDate, todayIso } from '@/lib/date'
import { draftReply, summariseWeek, type WeekInput, type WeekSummary } from '@/lib/weekSummary'
import { useMemberDetail } from '@/pages/admin/MemberDetailPage'
import type { CheckIn } from '@/types/checkIn'

/**
 * The weekly check-in: the last month's average scores, then the weeks the member wrote a note in, newest first, each
 * with a box to answer. Weeks without a note are only stored. Above the box, the week in numbers (workouts against the
 * plan, weight, food log, steps) and a button that turns them into a first draft of the reply.
 */
export function MemberCheckInsTab() {
  const { member } = useMemberDetail()
  const { data: checkIns, isLoading, isError, error } = useMemberCheckIns(member.id)
  const week = useWeekData(member.id)

  if (isLoading) {
    return <div className="h-32 animate-pulse rounded-2xl border border-border bg-surface" />
  }
  if (isError) {
    return <p className="text-xs text-error">Yüklenemedi: {error.message}</p>
  }
  if (!checkIns || checkIns.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-surface p-6 text-sm italic text-text-muted">
        Henüz haftalık değerlendirme göndermedi. Hatırlatma kendiliğinden gidiyor; istersen Mesajlar'dan da sorabilirsin.
      </p>
    )
  }

  const averages = monthAverages(checkIns, todayIso())
  const withNote = checkIns.filter((checkIn) => checkIn.note !== null)

  return (
    <div className="space-y-4">
      <section aria-label="Son 1 ayın ortalaması" className="rounded-2xl border border-border bg-surface p-5">
        <h3 className="text-sm font-semibold text-text-primary">Son 1 ayın ortalaması</h3>
        {averages ? (
          <>
            <p className="mt-0.5 text-xs text-text-muted">{averages.weeks} haftanın puanları, 1–5 arası.</p>
            <dl className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {averages.scales.map((scale) => (
                <div key={scale.key} className="rounded-xl border border-border bg-surface-elevated p-3">
                  <dt className="text-xs text-text-secondary">{scale.label}</dt>
                  <dd className="mt-1 font-display text-xl font-bold text-text-primary">{scale.average.toLocaleString('tr-TR')}</dd>
                  <dd className="mt-0.5 text-xs text-text-muted">
                    1 {scale.low} · 5 {scale.high}
                  </dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p className="mt-1 text-xs text-text-muted">Son 1 ayda haftalık takip girmedi.</p>
        )}
      </section>
      {withNote.length === 0 ? <p className="text-sm italic text-text-muted">Not yazdığı hafta yok; yanıt bekleyen bir şey de yok.</p> : null}
      {withNote.map((checkIn) => (
        <CheckInCard
          key={checkIn.id}
          memberId={member.id}
          checkIn={checkIn}
          summary={week ? summariseWeek({ ...week, weekStart: checkIn.weekStart }) : null}
        />
      ))}
    </div>
  )
}

/** Everything the weekly summary needs, loaded once for all the check-ins; null until it has arrived. */
function useWeekData(memberId: string): Omit<WeekInput, 'weekStart'> | null {
  const logs = useMemberWorkoutLogs(memberId).data
  const measurements = useMemberMeasurements(memberId).data
  const intake = useMemberIntake(memberId).data
  const activity = useMemberActivity(memberId).data
  const plans = useMemberPlans(memberId).data
  if (!logs || !measurements) {
    return null
  }
  const active = plans?.find((plan) => plan.active)
  return {
    workoutDates: logs.map((log) => log.performedOn),
    plannedPerWeek: active ? active.days.length : null,
    measurements,
    intake: intake ?? [],
    activity: activity ?? [],
  }
}

function WeekFacts({ summary }: { summary: WeekSummary }) {
  const facts = [
    summary.plannedPerWeek ? `${summary.workouts}/${summary.plannedPerWeek} antrenman` : `${summary.workouts} antrenman`,
    summary.weightKg != null
      ? `${summary.weightKg.toLocaleString('tr-TR')} kg${
          summary.weightChangeKg != null ? ` (${summary.weightChangeKg > 0 ? '+' : ''}${summary.weightChangeKg.toLocaleString('tr-TR')})` : ''
        }`
      : 'tartı yok',
    summary.foodDays > 0 ? `${summary.foodDays} gün yemek kaydı` : 'yemek kaydı yok',
    summary.averageSteps != null ? `ort. ${summary.averageSteps.toLocaleString('tr-TR')} adım` : null,
    summary.cardioMinutes > 0 ? `${summary.cardioMinutes} dk kardiyo` : null,
  ].filter((fact): fact is string => fact !== null)
  return (
    <ul aria-label="Haftanın özeti" className="mt-3 flex flex-wrap gap-1.5">
      {facts.map((fact) => (
        <li key={fact} className="rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-xs text-text-secondary">
          {fact}
        </li>
      ))}
    </ul>
  )
}

function CheckInCard({ memberId, checkIn, summary }: { memberId: string; checkIn: CheckIn; summary: WeekSummary | null }) {
  const reply = useReplyToCheckIn(memberId)
  const [text, setText] = useState(checkIn.coachReply ?? '')

  return (
    <article className="rounded-2xl border border-border bg-surface p-5">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-text-primary">{formatDate(checkIn.weekStart)} haftası</p>
        {checkIn.coachReply ? (
          <span className="text-xs font-semibold text-success">Yanıtlandı</span>
        ) : (
          <span className="text-xs font-semibold text-warning">Yanıt bekliyor</span>
        )}
      </div>
      <CheckInSummary checkIn={checkIn} />
      {checkIn.note ? <p className="mt-3 text-sm leading-relaxed text-text-secondary">{checkIn.note}</p> : null}
      {summary ? <WeekFacts summary={summary} /> : null}

      <form
        className="mt-4 space-y-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (text.trim() !== '') {
            reply.mutate({ checkInId: checkIn.id, reply: text.trim() })
          }
        }}
      >
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Yanıtın…"
          className={textareaClasses}
        />
        {reply.isError ? <p className="text-xs text-error">{reply.error.message}</p> : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="sm" disabled={reply.isPending || text.trim() === ''}>
            {checkIn.coachReply ? 'Yanıtı Güncelle' : 'Yanıtla'}
          </Button>
          {summary ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setText((current) => (current.trim() ? `${draftReply(summary)}\n\n${current}` : `${draftReply(summary)}\n\n`))}
            >
              Özeti yanıta ekle
            </Button>
          ) : null}
        </div>
      </form>
    </article>
  )
}

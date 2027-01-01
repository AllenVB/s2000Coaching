import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { useAddCoachNote, useAttention, useCoachNotes } from '@/api/adminMembersApi'
import { useMemberCardioPlans } from '@/api/cardioApi'
import { useMemberCheckIns } from '@/api/checkInApi'
import { useMemberMeasurements } from '@/api/measurementsApi'
import { useMemberMemberships } from '@/api/membershipApi'
import { useMemberMessages, useSendCoachMessage } from '@/api/messagesApi'
import { useMemberNutritionPlans } from '@/api/nutritionApi'
import { useMemberQuestionnaire } from '@/api/questionnaireApi'
import { useMemberPlans, useMemberWorkoutLogs } from '@/api/trainingApi'
import { Disclosure } from '@/components/ui/Disclosure'
import { MoodTrendCard } from '@/components/admin/MoodTrendCard'
import { ProgressReportButton } from '@/components/plans/ProgressReportButton'
import { useMemberMoods } from '@/api/moodApi'
import { Button } from '@/components/ui/Button'
import { textareaClasses } from '@/components/ui/FormField'
import { attentionLink } from '@/lib/attentionLinks'
import { monthAverages } from '@/lib/checkInAverages'
import { formatDate, formatDateTime, todayIso } from '@/lib/date'
import { summariseMonth } from '@/lib/memberMonth'
import { formatAmount } from '@/lib/weeklyNutrition'
import { useMemberDetail } from '@/pages/admin/MemberDetailPage'
import { weeklyMinutes } from '@/types/cardio'
import { EQUIPMENT, GOALS } from '@/types/questionnaire'

const SEVERITY_CLASSES: Record<number, string> = {
  5: 'border-error/40 bg-error/10 text-error',
  4: 'border-error/40 bg-error/10 text-error',
  3: 'border-warning/40 bg-warning/10 text-warning',
}

/**
 * "Özet": everything about one student on one screen, so a revision starts from the whole picture: what needs
 * attention, the three plans as they stand, what they logged lately, how the numbers move, what they wrote, the
 * coach's own notes, the membership and the starting questionnaire. Each card leads to its full page.
 */
export function StudentOverviewTab() {
  const { member } = useMemberDetail()

  return (
    <div className="space-y-4">
      {/* What a coach looks at every time: what needs doing, the plans, training and body lately, the package. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Wide cards span both columns; the half-width ones are listed in pairs, so no card is left alone in a row. */}
        <AttentionCard memberId={member.id} />
        <PlansCard memberId={member.id} />
        <ActivityCard memberId={member.id} />
        <MeasurementsCard memberId={member.id} />
        <MembershipCard memberId={member.id} />
      </div>
      {/* The rest is a tap away rather than a long scroll every time. */}
      <Disclosure title="Daha fazla" hint="Haftalık takip, mesajlar, günlük durum, notlar, anket">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <MoodTrendCard memberId={member.id} />
          <CheckInCard memberId={member.id} />
          <MessagesCard memberId={member.id} />
          <NotesCard memberId={member.id} />
          <QuestionnaireCard memberId={member.id} />
        </div>
      </Disclosure>
    </div>
  )
}

function Card({ title, link, linkLabel, children, wide = false }: { title: string; link?: string; linkLabel?: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 ${wide ? 'lg:col-span-2' : ''}`}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">{title}</h2>
        {link ? (
          <Link to={link} className="inline-flex min-h-10 items-center text-xs font-semibold text-primary hover:underline">
            {linkLabel ?? 'Tümü'} →
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  )
}

function Muted({ children }: { children: ReactNode }) {
  return <p className="text-sm text-text-muted">{children}</p>
}

function AttentionCard({ memberId }: { memberId: string }) {
  const { data } = useAttention()
  const reasons = data?.items.find((item) => item.memberId === memberId)?.reasons ?? []
  return (
    <Card title="Dikkat" wide>
      {reasons.length === 0 ? (
        <p className="text-sm text-success">Şu an bekleyen bir şey yok.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {reasons.map((reason) => (
            <li key={reason.code}>
              <Link
                to={attentionLink(reason.code, memberId)}
                className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium transition-opacity hover:opacity-80 ${SEVERITY_CLASSES[reason.severity] ?? 'border-border text-text-secondary'}`}
              >
                {reason.label} →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function MembershipCard({ memberId }: { memberId: string }) {
  const { data: memberships } = useMemberMemberships(memberId)
  const current = memberships?.find((membership) => membership.active) ?? memberships?.[0]
  return (
    <Card title="Üyelik" link="bilgiler" linkLabel="Yönet" wide>
      {!memberships ? (
        <Muted>Yükleniyor…</Muted>
      ) : !current ? (
        <Muted>Üyelik kaydı yok.</Muted>
      ) : (
        <>
          <p className="text-sm font-semibold text-text-primary">{current.label}</p>
          <p className={`mt-1 text-sm ${current.daysLeft <= 7 ? 'text-warning' : 'text-text-secondary'}`}>
            {formatDate(current.startsOn)} – {formatDate(current.endsOn)} ·{' '}
            {current.daysLeft > 0 ? `${current.daysLeft} gün kaldı` : current.daysLeft === 0 ? 'bugün bitiyor' : 'süresi doldu'}
          </p>
        </>
      )}
    </Card>
  )
}

function PlansCard({ memberId }: { memberId: string }) {
  const training = useMemberPlans(memberId).data?.find((plan) => plan.active)
  const nutrition = useMemberNutritionPlans(memberId).data?.find((plan) => plan.active)
  const cardio = useMemberCardioPlans(memberId).data?.find((plan) => plan.active)
  const rows = [
    {
      label: 'Antrenman',
      value: training
        ? `${training.name} · ${training.days.length} gün · ${training.days.reduce((total, day) => total + day.exercises.length, 0)} hareket`
        : null,
      to: 'planlar?tur=antrenman',
    },
    {
      label: 'Beslenme',
      value: nutrition ? `${nutrition.name}${nutrition.targetCalories ? ` · ${nutrition.targetCalories} kcal` : ''}` : null,
      to: 'planlar?tur=beslenme',
    },
    {
      label: 'Kardiyo',
      value: cardio ? `${cardio.name} · ${cardio.sessions.length} seans · ${weeklyMinutes(cardio)} dk/hafta` : null,
      to: 'planlar?tur=kardiyo',
    },
  ]
  return (
    <Card title="Aktif planlar" wide>
      <ul className="grid gap-2 sm:grid-cols-3">
        {rows.map((row) => (
          <li key={row.label}>
            <Link to={row.to} className="block h-full rounded-xl border border-border bg-surface-elevated p-3 transition-colors hover:border-primary/60">
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">{row.label}</span>
              <span className={`mt-1 block text-sm ${row.value ? 'text-text-primary' : 'text-warning'}`}>{row.value ?? 'Plan yok — oluştur'}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function ActivityCard({ memberId }: { memberId: string }) {
  const { member } = useMemberDetail()
  const { data: logs } = useMemberWorkoutLogs(memberId)
  const { data: measurements } = useMemberMeasurements(memberId)
  const { data: checkIns } = useMemberCheckIns(memberId)
  const { data: moods } = useMemberMoods(memberId)
  if (!logs) {
    return (
      <Card title="Son 30 gün">
        <Muted>Yükleniyor…</Muted>
      </Card>
    )
  }
  const month = summariseMonth(
    logs.map((log) => log.performedOn),
    (measurements ?? []).map((entry) => ({ measuredOn: entry.measuredOn, weightKg: entry.weightKg })),
    todayIso(),
  )
  const recent = [...logs].sort((a, b) => b.performedOn.localeCompare(a.performedOn)).slice(0, 4)
  return (
    <Card title="Son 30 gün" link="antrenmanlar" linkLabel="Antrenmanlar">
      <dl className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Antrenman" value={`${month.workoutDays} gün`} />
        <Stat label="Aktif hafta" value={`${month.activeWeeks}/4`} />
        <Stat label="Önceki 30 gün" value={`${month.previousWorkoutDays} gün`} />
      </dl>
      {recent.length > 0 ? (
        <ul className="mt-3 space-y-1 text-sm">
          {recent.map((log) => (
            <li key={log.id} className="flex justify-between gap-3">
              <span className="truncate text-text-primary">{log.dayName}</span>
              <span className="shrink-0 text-text-muted">
                {formatDate(log.performedOn)} · {log.sets.length} set
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-warning">Henüz antrenman kaydı yok.</p>
      )}
      <div className="mt-3">
        <ProgressReportButton memberName={member.fullName} data={{ measurements, workouts: logs, checkIns, moods }} />
      </div>
    </Card>
  )
}

function MeasurementsCard({ memberId }: { memberId: string }) {
  const { data: measurements } = useMemberMeasurements(memberId)
  const ordered = [...(measurements ?? [])].sort((a, b) => b.measuredOn.localeCompare(a.measuredOn))
  const latest = ordered[0]
  const first = ordered[ordered.length - 1]
  return (
    <Card title="Ölçümler" link="olcumler">
      {!measurements ? (
        <Muted>Yükleniyor…</Muted>
      ) : !latest ? (
        <Muted>Henüz ölçüm yok.</Muted>
      ) : (
        <dl className="grid grid-cols-3 gap-2 text-center">
          <Stat label="Son kilo" value={`${formatAmount(latest.weightKg)} kg`} />
          <Stat
            label="Başlangıçtan"
            value={first && first.id !== latest.id ? `${latest.weightKg - first.weightKg > 0 ? '+' : ''}${formatAmount(Math.round((latest.weightKg - first.weightKg) * 10) / 10)} kg` : '—'}
          />
          <Stat label="Son ölçüm" value={formatDate(latest.measuredOn)} />
        </dl>
      )}
    </Card>
  )
}

function CheckInCard({ memberId }: { memberId: string }) {
  const { data: checkIns } = useMemberCheckIns(memberId)
  const latest = [...(checkIns ?? [])].sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0]
  const averages = monthAverages(checkIns ?? [], todayIso())
  return (
    <Card title="Haftalık takip" link="haftalik">
      {!checkIns ? (
        <Muted>Yükleniyor…</Muted>
      ) : !latest ? (
        <Muted>Henüz haftalık takip girilmedi.</Muted>
      ) : (
        <>
          <p className="text-xs text-text-muted">
            {averages ? `Son 1 ayın ortalaması (1–5), ${averages.weeks} hafta` : `Son 1 ayda girmedi; sonuncusu ${formatDate(latest.weekStart)} haftası`}
          </p>
          {averages ? (
            <dl className="mt-2 grid grid-cols-4 gap-2 text-center">
              {averages.scales.map((scale) => (
                <Stat key={scale.key} label={scale.label} value={scale.average.toLocaleString('tr-TR')} />
              ))}
            </dl>
          ) : null}
          {latest.note ? <p className="mt-2 line-clamp-2 text-sm text-text-secondary">"{latest.note}"</p> : null}
          {latest.note && !latest.coachReply ? <p className="mt-2 text-xs text-warning">Yanıtını bekliyor.</p> : null}
        </>
      )}
    </Card>
  )
}

function MessagesCard({ memberId }: { memberId: string }) {
  const { data: messages } = useMemberMessages(memberId)
  const send = useSendCoachMessage(memberId)
  const [body, setBody] = useState('')
  const last = (messages ?? []).slice(-3)
  return (
    <Card title="Mesajlar" link="mesajlar">
      {last.length === 0 ? (
        <Muted>Henüz mesaj yok.</Muted>
      ) : (
        <ul className="space-y-1.5">
          {last.map((message) => (
            <li
              key={message.id}
              className={`rounded-xl px-3 py-2 text-sm ${message.sender === 'COACH' ? 'ml-6 bg-primary/10 text-text-primary' : 'mr-6 bg-surface-elevated text-text-primary'}`}
            >
              <span className="line-clamp-3">{message.body}</span>
              <span className="mt-0.5 block text-xs text-text-muted">{formatDateTime(message.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
      <form
        className="mt-3 flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (body.trim()) send.mutate({ body: body.trim() }, { onSuccess: () => setBody('') })
        }}
      >
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={2}
          maxLength={4000}
          placeholder="Kısa bir yanıt yaz…"
          aria-label="Mesaj"
          className={`${textareaClasses} min-h-0 flex-1`}
        />
        <Button type="submit" size="sm" disabled={send.isPending || !body.trim()}>
          Gönder
        </Button>
      </form>
      {send.isError ? <p className="mt-1 text-xs text-error">{send.error.message}</p> : null}
    </Card>
  )
}

function NotesCard({ memberId }: { memberId: string }) {
  const { data: notes } = useCoachNotes(memberId)
  const add = useAddCoachNote(memberId)
  const [body, setBody] = useState('')
  return (
    <Card title="Notların (yalnız sen görürsün)" link="notlar" wide>
      {(notes ?? []).length === 0 ? (
        <Muted>Not yok.</Muted>
      ) : (
        <ul className="space-y-1.5">
          {(notes ?? []).slice(0, 3).map((note) => (
            <li key={note.id} className="rounded-xl bg-surface-elevated px-3 py-2 text-sm text-text-primary">
              <span className="line-clamp-3">{note.body}</span>
              <span className="mt-0.5 block text-xs text-text-muted">{formatDate(note.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
      <form
        className="mt-3 flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (body.trim()) add.mutate({ body: body.trim() }, { onSuccess: () => setBody('') })
        }}
      >
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={2}
          maxLength={4000}
          placeholder="Revize için not al…"
          aria-label="Not"
          className={`${textareaClasses} min-h-0 flex-1`}
        />
        <Button type="submit" size="sm" variant="secondary" disabled={add.isPending || !body.trim()}>
          Ekle
        </Button>
      </form>
    </Card>
  )
}

function QuestionnaireCard({ memberId }: { memberId: string }) {
  const { data } = useMemberQuestionnaire(memberId)
  const answers = data?.answers
  return (
    <Card title="Başlangıç anketi" link="bilgiler" linkLabel="Ayrıntı" wide>
      {!data ? (
        <Muted>Yükleniyor…</Muted>
      ) : !answers ? (
        <p className="text-sm text-warning">Üye anketi henüz doldurmadı.</p>
      ) : (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Hedef" value={GOALS.find((goal) => goal.value === answers.goal)?.label ?? answers.goal} />
          <Stat label="Haftada" value={`${answers.trainingDaysPerWeek} gün`} />
          <Stat label="Nerede" value={EQUIPMENT.find((entry) => entry.value === answers.equipment)?.label ?? answers.equipment} />
          <Stat label="Sakatlık" value={answers.injuries?.trim() ? answers.injuries : 'Yok'} />
        </dl>
      )}
    </Card>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-elevated px-2 py-2">
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className="mt-0.5 truncate text-sm font-semibold text-text-primary" title={value}>
        {value}
      </dd>
    </div>
  )
}

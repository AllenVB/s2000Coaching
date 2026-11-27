import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import type { WorkoutLog } from '@/types/training'

import { useDeleteMyWorkoutLog, useMyTrainingPlan, useMyTrainingStats, useMyWorkoutLogs } from '@/api/trainingApi'
import { useMemberMealPhotos } from '@/api/mealPhotoApi'
import { useMemberWeeklyNutrition } from '@/api/weeklyNutritionApi'
import { ActivityLog } from '@/components/history/ActivityLog'
import { DailyIntakeLog } from '@/components/history/DailyIntakeLog'
import { WeekTracker } from '@/components/history/WeekTracker'
import { WorkoutTableLogger } from '@/components/history/WorkoutTableLogger'
import { HealthDataConsent } from '@/components/member/HealthDataConsent'
import { MealPhotoDiary } from '@/components/nutrition/MealPhotoDiary'
import { WeeklyNutritionAlbum } from '@/components/nutrition/WeeklyNutritionAlbum'
import { TrainingStatsView } from '@/components/training/TrainingStatsView'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { TrashIcon } from '@/components/ui/icons'
import { ComingSoonCard, PageHeading } from '@/components/ui/PageHeading'
import { TabPanel } from '@/components/ui/TabPanel'
import { SectionTabs, tabFromParam } from '@/components/ui/SectionTabs'
import { useMemberProfileSync } from '@/hooks/useMemberProfileSync'
import { currentMonthIso, formatDate, todayIso } from '@/lib/date'
import { exercisesOf, exerciseCount, formatMonth, groupByMonth, recentLogs, setText, totalReps } from '@/lib/workoutStats'
import { CoachReactionNote } from '@/components/training/CoachReactionNote'

const TABS = [
  { value: 'antrenman', label: 'Antrenman' },
  { value: 'beslenme', label: 'Beslenme' },
  { value: 'aktivite', label: 'Kardiyo & Adım' },
] as const

/** How far back "Geçmiş Verilerim" reaches. Older sessions are kept (the coach and the progress charts use them). */
const HISTORY_MONTHS = 3

/**
 * "Antrenman Verilerim": where the member writes down what they actually did — the date first, then the repetitions
 * and weight of each set of that day of the programme — and reads back the last three months of it under "Geçmiş
 * Verilerim". The other tabs hold each day's food and water, and steps and cardio.
 */
export function MemberHistoryPage() {
  const { member } = useMemberProfileSync()
  const [params, setParams] = useSearchParams()
  const tab = tabFromParam(params.get('sekme'), [...TABS])

  return (
    <>
      <PageHeading
        title="Antrenman Verilerim"
        description="Tarihi seç, o gün yaptığın hareketlerin tekrar ve kilolarını gir. Kaydettiklerin Geçmiş Verilerim'de son 3 ay boyunca görünür; beslenme, adım ve kardiyonu da yan sekmelerden girersin."
      />
      <SectionTabs label="Kayıt türü" tabs={[...TABS]} value={tab} onChange={(next) => setParams({ sekme: next }, { replace: true })} />
      <TabPanel tabs={TABS} value={tab} onChange={(next) => setParams({ sekme: next }, { replace: true })}>
        {tab === 'antrenman' ? (
          <WorkoutHistory />
        ) : member?.healthDataConsentAt ? (
          tab === 'aktivite' ? <ActivityLog /> : <NutritionHistory />
        ) : member ? (
          <HealthDataConsent />
        ) : null}
      </TabPanel>
    </>
  )
}

function NutritionHistory() {
  const weekly = useMemberWeeklyNutrition()
  const meals = useMemberMealPhotos()
  return (
    <div className="space-y-10">
      <MealPhotoDiary source={meals} />
      <DailyIntakeLog />
      <section>
        <h2 className="mb-1 text-sm font-bold uppercase tracking-wider text-text-primary">Haftalık Özet ve Fotoğraf</h2>
        <p className="mb-4 text-xs leading-relaxed text-text-secondary">
          Haftanın toplam kalorisi, yüzdeleri ve tek fotoğrafı; geçmiş haftalar da girilebilir.
        </p>
        <WeeklyNutritionAlbum source={weekly} />
      </section>
    </div>
  )
}

function WorkoutHistory() {
  const { data: plan, isLoading: planLoading } = useMyTrainingPlan()
  const { data: logs, isPending, error } = useMyWorkoutLogs()
  const { data: stats } = useMyTrainingStats()
  const deleteLog = useDeleteMyWorkoutLog()
  const [deleting, setDeleting] = useState<WorkoutLog | null>(null)
  const [target, setTarget] = useState<{ dayId: string; date: string } | null>(null)
  const loggerRef = useRef<HTMLDivElement>(null)

  if (isPending || planLoading) {
    return <div className="h-40 animate-pulse rounded-2xl border border-border bg-surface" />
  }
  if (error) {
    return (
      <p className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">
        Geçmişin yüklenemedi: {error.message}
      </p>
    )
  }

  // Only days of the programme the member is on can be opened again; an older programme's days are not shown.
  const activeDayIds = new Set(plan?.days.map((day) => day.id) ?? [])
  const current = target ?? (plan?.days[0] ? { dayId: plan.days[0].id, date: todayIso() } : null)
  const edit = (log: WorkoutLog) => {
    setTarget({ dayId: log.dayId, date: log.performedOn })
    loggerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const recent = recentLogs(logs ?? [], todayIso(), HISTORY_MONTHS)
  const months = groupByMonth(recent)

  return (
    <div className="space-y-6">
      <div ref={loggerRef}>
        {plan && current ? (
          <WorkoutTableLogger plan={plan} logs={logs ?? []} dayId={current.dayId} date={current.date} onChange={setTarget} />
        ) : (
          <ComingSoonCard
            title="Antrenman Programın Hazırlanıyor"
            description="Koçun programını atadığında tekrar ve kilolarını buradaki tabloya girebileceksin."
          />
        )}
      </div>

      <WeekTracker trainedDates={new Set((logs ?? []).map((log) => log.performedOn))} />

      <section aria-labelledby="gecmis-verilerim">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="gecmis-verilerim" className="text-sm font-bold uppercase tracking-wider text-text-primary">
            Geçmiş Verilerim
          </h2>
          <span className="text-xs text-text-muted">
            Son {HISTORY_MONTHS} ay · {recent.length} antrenman
          </span>
        </div>

        {recent.length > 0 ? (
          <div className="space-y-6">
            <SummaryRow logs={recent} />
            {months.map(({ month, logs: monthLogs }) => (
              <section key={month}>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  {formatMonth(month)} · {monthLogs.length} antrenman
                </h3>
                <ul className="space-y-2.5">
                  {monthLogs.map((log) => (
                    <LogRow
                      key={log.id}
                      log={log}
                      onEdit={activeDayIds.has(log.dayId) ? () => edit(log) : undefined}
                      onDelete={() => setDeleting(log)}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-border bg-surface p-6 text-sm italic text-text-muted">
            {logs && logs.length > 0
              ? `Son ${HISTORY_MONTHS} ayda kayıtlı antrenmanın yok. Yukarıdan tarihi seçip yeni bir antrenman gir.`
              : 'Henüz kayıtlı antrenmanın yok. Yukarıdan tarihi seçip ilk antrenmanını kaydet.'}
          </p>
        )}
        {logs && logs.length > recent.length ? (
          <p className="mt-3 text-xs text-text-muted">
            Daha eski antrenmanların silinmedi; koçun görebilir ve ilerleme grafiklerinde kullanılır.
          </p>
        ) : null}
      </section>

      {stats && recent.length > 0 ? <TrainingStatsView stats={stats} /> : null}

      {deleting ? (
        <ConfirmDialog
          title="Antrenmanı Sil"
          confirmLabel="Evet, Sil"
          tone="danger"
          isPending={deleteLog.isPending}
          error={deleteLog.isError ? deleteLog.error.message : null}
          description={`${formatDate(deleting.performedOn)} tarihli "${deleting.dayName}" antrenman kaydını silmek istediğine emin misin? Setleri de silinir.`}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleteLog.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
        />
      ) : null}
    </div>
  )
}

function SummaryRow({ logs }: { logs: WorkoutLog[] }) {
  const sets = logs.reduce((sum, log) => sum + log.sets.length, 0)
  const thisMonth = logs.filter((log) => log.performedOn.startsWith(currentMonthIso()))

  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      <SummaryCard label={`Son ${HISTORY_MONTHS} ay`} value={String(logs.length)} unit="antrenman" />
      <SummaryCard label="Bu ay" value={String(thisMonth.length)} unit="antrenman" />
      <SummaryCard label="Toplam" value={sets.toLocaleString('tr-TR')} unit="set" />
    </div>
  )
}

function SummaryCard({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-3.5 sm:p-5">
      <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">{label}</span>
      <p className="mt-1 font-display text-2xl font-bold text-text-primary">{value}</p>
      <span className="text-xs text-text-secondary">{unit}</span>
    </div>
  )
}

function LogRow({ log, onEdit, onDelete }: { log: WorkoutLog; onEdit?: () => void; onDelete: () => void }) {
  return (
    <li className="rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-semibold text-text-primary">{log.dayName}</span>
        <span className="flex items-center gap-3 text-xs text-text-muted">
          {formatDate(log.performedOn)}
          {onEdit ? (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex min-h-10 items-center font-semibold uppercase tracking-wide text-primary hover:underline"
              aria-label={`${formatDate(log.performedOn)} antrenmanını düzenle`}
            >
              Düzenle
            </button>
          ) : null}
          <button
            type="button"
            onClick={onDelete}
            aria-label={`${formatDate(log.performedOn)} antrenmanını sil`}
            className="text-text-muted transition-colors hover:text-error"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </span>
      </div>
      <p className="mt-1.5 text-xs text-text-secondary">
        {exerciseCount(log)} hareket · {log.sets.length} set · {totalReps(log)} tekrar
      </p>
      <ul className="mt-3 space-y-2 border-t border-border pt-3">
        {exercisesOf(log).map((exercise) => (
          <li key={exercise.name} className="text-xs">
            <span className="font-semibold text-text-primary">{exercise.name}</span>
            <span className="mt-1 flex flex-wrap gap-1.5">
              {exercise.sets.map((set, index) => (
                <span
                  key={index}
                  className="rounded-md bg-surface-elevated px-2 py-1 tabular-nums text-text-secondary"
                  title={`${index + 1}. set`}
                >
                  {setText(set)}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
      {log.note ? (
        <p className="mt-2 whitespace-pre-line border-t border-border pt-2 text-xs leading-relaxed text-text-secondary">{log.note}</p>
      ) : null}
      <CoachReactionNote log={log} />
    </li>
  )
}

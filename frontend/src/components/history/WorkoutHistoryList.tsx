import { useState } from 'react'

import type { WorkoutLog } from '@/types/training'

import { useDeleteMyWorkoutLog, useMyTrainingPlan, useMyTrainingStats, useMyWorkoutLogs } from '@/api/trainingApi'
import { WeekTracker } from '@/components/history/WeekTracker'
import { BestSetProgress } from '@/components/training/BestSetProgress'
import { CoachReactionNote } from '@/components/training/CoachReactionNote'
import { MuscleAnalysisCard } from '@/components/training/MuscleAnalysisCard'
import { MuscleHeatmapCard } from '@/components/training/MuscleHeatmapCard'
import { TrainingStatsView } from '@/components/training/TrainingStatsView'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { TrashIcon } from '@/components/ui/icons'
import { bestSetIndex, oneRepMax } from '@/lib/bestSet'
import { currentMonthIso, formatDate, todayIso } from '@/lib/date'
import { exercisesOf, exerciseCount, formatMonth, groupByMonth, recentLogs, setText, totalReps } from '@/lib/workoutStats'

/** How far back the list reaches. Older sessions are kept (the coach and the progress charts use them). */
const HISTORY_MONTHS = 3

/**
 * "Geçmiş verilerim" for workouts on Planlarım: the muscle map, this week's ticks, the last three months of sessions month by month,
 * and the progress figures. "Düzenle" hands a session of the current plan back to the entry view.
 */
export function WorkoutHistoryList({ onEdit }: { onEdit: (log: WorkoutLog) => void }) {
  const { data: plan, isLoading: planLoading } = useMyTrainingPlan()
  const { data: logs, isPending, error } = useMyWorkoutLogs()
  const { data: stats } = useMyTrainingStats()
  const deleteLog = useDeleteMyWorkoutLog()
  const [deleting, setDeleting] = useState<WorkoutLog | null>(null)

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
  const recent = recentLogs(logs ?? [], todayIso(), HISTORY_MONTHS)
  const months = groupByMonth(recent)

  return (
    <div className="space-y-6">
      <MuscleHeatmapCard logs={logs ?? []} plans={[plan]} activePlan={plan} />
      <MuscleAnalysisCard logs={logs ?? []} plans={[plan]} />
      <WeekTracker trainedDates={new Set((logs ?? []).map((log) => log.performedOn))} />

      <section aria-label="Antrenman geçmişi">
        <p className="mb-3 text-xs text-text-muted">
          Son {HISTORY_MONTHS} ay · {recent.length} antrenman
        </p>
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
                      onEdit={activeDayIds.has(log.dayId) ? () => onEdit(log) : undefined}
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
              ? `Son ${HISTORY_MONTHS} ayda kayıtlı antrenmanın yok. Sağ üstteki + ile bugünün antrenmanını gir.`
              : 'Henüz kayıtlı antrenmanın yok. Sağ üstteki + ile ilk antrenmanını gir.'}
          </p>
        )}
        {logs && logs.length > recent.length ? (
          <p className="mt-3 text-xs text-text-muted">
            Daha eski antrenmanların silinmedi; koçun görebilir ve ilerleme grafiklerinde kullanılır.
          </p>
        ) : null}
      </section>

      <BestSetProgress logs={logs ?? []} />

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
        {exercisesOf(log).map((exercise) => {
          // The set that counts for progress: the highest estimated one-rep max (20 kg × 6 over 10 kg × 10).
          const best = bestSetIndex(exercise.sets)
          const bestValue = best === null ? null : oneRepMax(exercise.sets[best])
          return (
            <li key={exercise.name} className="text-xs">
              <span className="font-semibold text-text-primary">{exercise.name}</span>
              <span className="mt-1 flex flex-wrap gap-1.5">
                {exercise.sets.map((set, index) => (
                  <span
                    key={index}
                    className={`rounded-md px-2 py-1 tabular-nums ${
                      index === best ? 'border border-primary/50 bg-primary/10 font-semibold text-text-primary' : 'bg-surface-elevated text-text-muted'
                    }`}
                    title={index === best ? `${index + 1}. set · gelişim kaydı, 1RM ≈ ${bestValue} kg` : `${index + 1}. set`}
                  >
                    {index === best ? '★ ' : ''}
                    {setText(set)}
                  </span>
                ))}
              </span>
              {bestValue !== null ? (
                <span className="mt-1 block text-[12px] text-text-muted">★ gelişim kaydı · 1RM ≈ {bestValue.toLocaleString('tr-TR')} kg</span>
              ) : null}
            </li>
          )
        })}
      </ul>
      {log.note ? (
        <p className="mt-2 whitespace-pre-line border-t border-border pt-2 text-xs leading-relaxed text-text-secondary">{log.note}</p>
      ) : null}
      <CoachReactionNote log={log} />
    </li>
  )
}

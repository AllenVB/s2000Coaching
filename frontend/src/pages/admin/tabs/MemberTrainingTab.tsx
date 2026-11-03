import { useState } from 'react'

import {
  useActivatePlan,
  useCreateMemberPlan,
  useDeletePlan,
  useMemberPlans,
  useMemberTrainingStats,
  useMemberWorkoutLogs,
  usePlanTemplates,
} from '@/api/trainingApi'
import { TrainingStatsView } from '@/components/training/TrainingStatsView'
import { useMemberQuestionnaire } from '@/api/questionnaireApi'
import { PlanEditor } from '@/components/training/PlanEditor'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { inputClasses } from '@/components/ui/FormField'
import { TrashIcon } from '@/components/ui/icons'
import { formatDate } from '@/lib/date'
import { useMemberDetail } from '@/pages/admin/MemberDetailPage'
import type { SetLog } from '@/types/training'

export function MemberTrainingTab() {
  const { member } = useMemberDetail()
  const { data: plans, isLoading, isError, error } = useMemberPlans(member.id)
  const { data: templates } = usePlanTemplates()
  const { data: logs } = useMemberWorkoutLogs(member.id)
  const { data: stats } = useMemberTrainingStats(member.id)
  const { data: questionnaire } = useMemberQuestionnaire(member.id)
  // The member said how many days a week they can train; a template with that many days fits.
  const wantedDays = questionnaire?.answers?.trainingDaysPerWeek ?? null

  const createPlan = useCreateMemberPlan(member.id)
  const activatePlan = useActivatePlan()
  const deletePlan = useDeletePlan()

  const [name, setName] = useState('')
  const [templateId, setTemplateId] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed.length === 0) {
      return
    }
    createPlan.mutate(
      {
        input: { name: trimmed },
        templateId: templateId || undefined,
      },
      {
        onSuccess: (plan) => {
          setName('')
          setTemplateId('')
          setOpenId(plan.id)
        },
      },
    )
  }

  const deletingPlan = plans?.find((plan) => plan.id === deletingId)

  if (isLoading) {
    return <div className="h-32 animate-pulse rounded-2xl border border-border bg-surface" />
  }

  if (isError) {
    return (
      <p className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">
        Planlar yüklenemedi: {error.message}
      </p>
    )
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-text-primary">Plan Ata</h2>
        <p className="mb-4 text-xs leading-relaxed text-text-secondary">
          Plan, Gün 1 ile açılır; diğer günleri + simgesiyle (en fazla 7) ve egzersizleri adlarını yazarak
          siz eklersiniz. İsterseniz bir şablonu kopyalayın. Yeni plan otomatik olarak aktif olur; üye
          yalnızca aktif planı görür, değiştiremez.
        </p>
        <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
          <label className="min-w-[200px] flex-1">
            <span className="mb-1.5 block text-xs font-medium text-text-secondary">Plan Adı</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              type="text"
              placeholder="Örn: Ekim Bloğu"
              className={inputClasses}
            />
          </label>
          <label className="min-w-[200px] flex-1">
            <span className="mb-1.5 block text-xs font-medium text-text-secondary">
              Başlangıç
              {wantedDays !== null ? ` (★ = üyenin istediği ${wantedDays} günlük)` : ''}
            </span>
            <select
              value={templateId}
              onChange={(event) => setTemplateId(event.target.value)}
              className={inputClasses}
            >
              <option value="">Boş plan (Gün 1)</option>
              {templates?.map((template) => (
                <option key={template.id} value={template.id}>
                  {wantedDays !== null && template.days.length === wantedDays ? '★ ' : ''}
                  {template.name} ({template.days.length} gün)
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" disabled={createPlan.isPending || name.trim().length === 0}>
            {createPlan.isPending ? 'Oluşturuluyor…' : 'Planı Oluştur'}
          </Button>
        </form>
        {createPlan.isError ? <p className="mt-3 text-xs text-error">{createPlan.error.message}</p> : null}
      </section>

      {plans && plans.length > 0 ? (
        plans.map((plan) => (
          <section key={plan.id} className="rounded-2xl border border-border bg-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">{plan.name}</h2>
                  {plan.active ? (
                    <span className="inline-flex items-center rounded-full border border-success/40 bg-success/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-success">
                      Aktif
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-text-muted">
                  {plan.days.length} gün ·{' '}
                  {plan.days.reduce((total, day) => total + day.exercises.length, 0)} hareket · güncelleme:{' '}
                  {formatDate(plan.updatedAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!plan.active ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => activatePlan.mutate({ planId: plan.id })}
                    disabled={activatePlan.isPending}
                  >
                    Aktif Yap
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setOpenId(openId === plan.id ? null : plan.id)}
                >
                  {openId === plan.id ? 'Kapat' : 'Düzenle'}
                </Button>
                <button
                  type="button"
                  onClick={() => setDeletingId(plan.id)}
                  aria-label={`${plan.name} planını sil`}
                  className="text-text-muted transition-colors hover:text-error"
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </div>
            </div>

            {openId === plan.id ? (
              <div className="mt-5 border-t border-border pt-5">
                <PlanEditor plan={plan} />
              </div>
            ) : null}
          </section>
        ))
      ) : (
        <p className="rounded-2xl border border-border bg-surface p-6 text-sm italic text-text-muted">
          Bu üyeye henüz plan atanmadı.
        </p>
      )}

      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-4 border-b border-border pb-3 text-sm font-bold uppercase tracking-wider text-text-primary">
          Son Antrenmanlar
        </h2>
        {logs && logs.length > 0 ? (
          <ul className="space-y-2">
            {logs.slice(0, 10).map((log) => (
              <li
                key={log.id}
                className="rounded-xl border border-border bg-surface-elevated px-4 py-3 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-text-primary">{log.dayName}</span>
                  <span className="text-xs text-text-muted">{formatDate(log.performedOn)}</span>
                </div>
                <p className="mt-1 text-xs text-text-secondary">
                  {log.sets.length} set
                  {log.note ? ` · ${log.note}` : ''}
                </p>
                <SetBreakdown sets={log.sets} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm italic text-text-muted">Üye henüz antrenman kaydı girmedi.</p>
        )}
      </section>

      {stats ? <TrainingStatsView stats={stats} /> : null}

      {deletingPlan ? (
        <ConfirmDialog
          title="Planı Sil"
          confirmLabel="Evet, Sil"
          tone="danger"
          isPending={deletePlan.isPending}
          error={deletePlan.isError ? deletePlan.error.message : null}
          description={`"${deletingPlan.name}" planını silmek istediğinize emin misiniz? Bu plana girilmiş antrenman kayıtları da silinir.`}
          onCancel={() => setDeletingId(null)}
          onConfirm={() =>
            deletePlan.mutate({ planId: deletingPlan.id }, { onSuccess: () => setDeletingId(null) })
          }
        />
      ) : null}
    </div>
  )
}

/**
 * What the member actually entered, grouped by exercise: the set count, the reps and the load.
 * A set count alone cannot be coached from — whether the weight went up is the whole point —
 * so the numbers are shown rather than summarised away. Repeated identical sets collapse
 * ("3 × 10 × 80 kg") because that is how a session is read on paper.
 */
function SetBreakdown({ sets }: { sets: SetLog[] }) {
  if (sets.length === 0) {
    return null
  }

  const byExercise = new Map<string, SetLog[]>()
  for (const set of sets) {
    const name = set.exerciseName || 'Hareket'
    const list = byExercise.get(name)
    if (list) {
      list.push(set)
    } else {
      byExercise.set(name, [set])
    }
  }

  return (
    <ul className="mt-2 space-y-1 border-t border-border pt-2">
      {[...byExercise.entries()].map(([name, rows]) => (
        <li key={name} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
          <span className="font-medium text-text-primary">{name}</span>
          <span className="text-text-secondary">{describeSets(rows)}</span>
        </li>
      ))}
    </ul>
  )
}

/** "3 × 10 × 80 kg" when the sets match, otherwise each set as "10 × 80 kg", joined. */
function describeSets(rows: SetLog[]): string {
  const parts = rows
    .slice()
    .sort((a, b) => a.setNumber - b.setNumber)
    .map((set) => describeSet(set))
  const first = parts[0]
  if (first !== undefined && parts.every((part) => part === first)) {
    return parts.length > 1 ? `${parts.length} × ${first}` : first
  }
  return parts.join(' · ')
}

function describeSet(set: SetLog): string {
  const load = set.weightKg === null ? 'vücut ağırlığı' : `${set.weightKg} kg`
  const rpe = set.rpe === null ? '' : ` (RPE ${set.rpe})`
  return `${set.reps} × ${load}${rpe}`
}

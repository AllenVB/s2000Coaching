import {
  useActivateCardioPlan,
  useAssignCardioPlan,
  useCardioTemplates,
  useCreateCardioTemplate,
  useCreateMemberCardioPlan,
  useDeleteCardioPlan,
  useMemberCardioPlans,
  useSaveCardioPlan,
} from '@/api/cardioApi'
import {
  useActivateNutritionPlan,
  useAssignNutritionPlan,
  useCreateMemberNutritionPlan,
  useCreateNutritionTemplate,
  useDeleteNutritionPlan,
  useMemberNutritionPlans,
  useNutritionTemplates,
  useUpdateNutritionPlan,
} from '@/api/nutritionApi'
import {
  useActivatePlan,
  useAssignTrainingPlan,
  useCreateMemberPlan,
  useCreateTemplate,
  useDeletePlan,
  useMemberPlans,
  usePlanTemplates,
  useUpdatePlan,
} from '@/api/trainingApi'
import { CardioPlanEditor } from '@/components/cardio/CardioPlanEditor'
import { NutritionPlanEditor } from '@/components/nutrition/NutritionPlanEditor'
import { PlansPanel } from '@/components/plans/PlansPanel'
import type { PlanSet } from '@/lib/pdf/planPdf'
import { PlanEditor } from '@/components/training/PlanEditor'
import { weeklyMinutes } from '@/types/cardio'
import type { NutritionPlan } from '@/types/nutrition'
import type { TrainingPlan } from '@/types/training'

export interface PlanScope {
  /** A student's plans; without it, the template library. */
  memberId?: string
  /** Downloads plans as a PDF; left out, there is no PDF button. */
  onDownload?: (plans: PlanSet) => Promise<void>
}

const templateOf = (start: string) => (start.startsWith('sablon:') ? start.slice('sablon:'.length) : undefined)

export function TrainingPlans({ memberId, onDownload }: PlanScope) {
  const forMember = useMemberPlans(memberId ?? '')
  const templates = usePlanTemplates()
  const createForMember = useCreateMemberPlan(memberId ?? '')
  const createTemplate = useCreateTemplate()
  const update = useUpdatePlan()
  const activate = useActivatePlan()
  const remove = useDeletePlan()
  const assign = useAssignTrainingPlan()
  const source = memberId ? forMember : templates

  return (
    <PlansPanel<TrainingPlan>
      historyKind="TRAINING"
      noun="antrenman"
      memberId={memberId}
      plans={source.data}
      isLoading={source.isLoading}
      error={source.error}
      templates={templates.data}
      startOptions={memberId ? [{ value: 'bos', label: 'Boş (Gün 1 ile)' }] : []}
      summary={(plan) =>
        `${plan.days.length} gün · ${plan.days.reduce((total, day) => total + day.exercises.length, 0)} hareket`
      }
      create={(name, start) =>
        memberId
          ? createForMember.mutateAsync({ input: { name }, templateId: templateOf(start) })
          : createTemplate.mutateAsync({ input: { name } })
      }
      rename={(plan, name) => update.mutateAsync({ planId: plan.id, input: { name, note: plan.note } })}
      activate={(plan) => activate.mutateAsync({ planId: plan.id })}
      remove={(plan) => remove.mutateAsync({ planId: plan.id })}
      assign={(plan, memberIds) => assign.mutateAsync({ planId: plan.id, memberIds })}
      download={onDownload ? (plan) => onDownload({ training: plan }) : undefined}
      editor={(plan) => <PlanEditor plan={plan} />}
    />
  )
}

export function NutritionPlans({ memberId, onDownload }: PlanScope) {
  const forMember = useMemberNutritionPlans(memberId ?? '')
  const templates = useNutritionTemplates()
  const createForMember = useCreateMemberNutritionPlan(memberId ?? '')
  const createTemplate = useCreateNutritionTemplate()
  const update = useUpdateNutritionPlan()
  const activate = useActivateNutritionPlan()
  const remove = useDeleteNutritionPlan()
  const assign = useAssignNutritionPlan()
  const source = memberId ? forMember : templates
  const starts = [
    { value: 'standart', label: 'Standart düzen (besinler hazır, miktarlar boş)' },
    { value: 'bos', label: 'Boş' },
  ]

  return (
    <PlansPanel<NutritionPlan>
      historyKind="NUTRITION"
      noun="beslenme"
      memberId={memberId}
      plans={source.data}
      isLoading={source.isLoading}
      error={source.error}
      templates={templates.data}
      startOptions={starts}
      summary={(plan) =>
        `${plan.meals.length} blok${plan.targetCalories ? ` · antrenman günü ${plan.targetCalories} kcal` : ''}`
      }
      create={(name, start) =>
        memberId
          ? createForMember.mutateAsync({ input: { name }, templateId: templateOf(start), blank: start === 'bos' })
          : createTemplate.mutateAsync({ input: { name }, blank: start === 'bos' })
      }
      rename={(plan, name) =>
        update.mutateAsync({
          planId: plan.id,
          input: {
            name,
            note: plan.note,
            targetCalories: plan.targetCalories,
            targetProteinG: plan.targetProteinG,
            targetCarbsG: plan.targetCarbsG,
            targetFatG: plan.targetFatG,
            restTargetCalories: plan.restTargetCalories,
            restTargetProteinG: plan.restTargetProteinG,
            restTargetCarbsG: plan.restTargetCarbsG,
            restTargetFatG: plan.restTargetFatG,
            waterLiters: plan.waterLiters,
          },
        })
      }
      activate={(plan) => activate.mutateAsync({ planId: plan.id })}
      remove={(plan) => remove.mutateAsync({ planId: plan.id })}
      assign={(plan, memberIds) => assign.mutateAsync({ planId: plan.id, memberIds })}
      download={onDownload ? (plan) => onDownload({ nutrition: plan }) : undefined}
      editor={(plan) => <NutritionPlanEditor plan={plan} />}
    />
  )
}

export function CardioPlans({ memberId, onDownload }: PlanScope) {
  const forMember = useMemberCardioPlans(memberId ?? '')
  const templates = useCardioTemplates()
  const createForMember = useCreateMemberCardioPlan(memberId ?? '')
  const createTemplate = useCreateCardioTemplate()
  const save = useSaveCardioPlan()
  const activate = useActivateCardioPlan()
  const remove = useDeleteCardioPlan()
  const assign = useAssignCardioPlan()
  const source = memberId ? forMember : templates

  return (
    <PlansPanel
      historyKind="CARDIO"
      noun="kardiyo"
      memberId={memberId}
      plans={source.data}
      isLoading={source.isLoading}
      error={source.error}
      templates={templates.data}
      startOptions={memberId ? [{ value: 'bos', label: 'Boş' }] : []}
      summary={(plan) => `${plan.sessions.length} seans · haftada ${weeklyMinutes(plan)} dk`}
      create={(name, start) =>
        memberId ? createForMember.mutateAsync({ name, templateId: templateOf(start) }) : createTemplate.mutateAsync(name)
      }
      rename={(plan, name) => save.mutateAsync({ planId: plan.id, name, note: plan.note, sessions: plan.sessions })}
      activate={(plan) => activate.mutateAsync(plan.id)}
      remove={(plan) => remove.mutateAsync(plan.id)}
      assign={(plan, memberIds) => assign.mutateAsync({ planId: plan.id, memberIds })}
      download={onDownload ? (plan) => onDownload({ cardio: plan }) : undefined}
      editor={(plan) => <CardioPlanEditor plan={plan} />}
    />
  )
}

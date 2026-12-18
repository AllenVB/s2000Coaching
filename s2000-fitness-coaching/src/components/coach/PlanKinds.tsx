import { CardioEditor } from '@/components/coach/CardioEditor'
import { NutritionEditor } from '@/components/coach/NutritionEditor'
import { PlanLibrary } from '@/components/coach/PlanLibrary'
import { TrainingEditor } from '@/components/coach/TrainingEditor'
import { weeklyMinutes, type CardioPlan } from '@/types/cardio'
import type { NutritionPlan } from '@/types/nutrition'
import type { TrainingPlan } from '@/types/training'

/** A kind's plans with its editor (website: PlanKinds): the template library, or one student's plans. */
export function TrainingPlans({ memberId }: { memberId?: string }) {
  return (
    <PlanLibrary<TrainingPlan>
      kind="training"
      memberId={memberId}
      summary={(plan) => `${plan.days.length} gün · ${plan.days.reduce((total, day) => total + day.exercises.length, 0)} hareket`}
      editor={(plan) => <TrainingEditor plan={plan} />}
    />
  )
}

export function NutritionPlans({ memberId }: { memberId?: string }) {
  return (
    <PlanLibrary<NutritionPlan>
      kind="nutrition"
      memberId={memberId}
      summary={(plan) => `${plan.meals.length} blok${plan.targetCalories ? ` · antrenman günü ${plan.targetCalories} kcal` : ''}`}
      editor={(plan) => <NutritionEditor plan={plan} />}
    />
  )
}

export function CardioPlans({ memberId }: { memberId?: string }) {
  return (
    <PlanLibrary<CardioPlan>
      kind="cardio"
      memberId={memberId}
      summary={(plan) => `${plan.sessions.length} seans · haftada ${weeklyMinutes(plan)} dk`}
      editor={(plan) => <CardioEditor plan={plan} />}
    />
  )
}

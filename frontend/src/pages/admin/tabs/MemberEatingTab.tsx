import { useMemberNutritionPlans } from '@/api/nutritionApi'
import { useCoachWeeklyNutrition } from '@/api/weeklyNutritionApi'
import { MemberIntakeHistory } from '@/components/nutrition/MemberIntakeHistory'
import { WeeklyNutritionAlbum } from '@/components/nutrition/WeeklyNutritionAlbum'
import { useMemberDetail } from '@/pages/admin/MemberDetailPage'

/** What the student ate: their daily entries against the active plan, and the weekly album with its photo. */
export function MemberEatingTab() {
  const { member } = useMemberDetail()
  const { data: plans } = useMemberNutritionPlans(member.id)
  const weekly = useCoachWeeklyNutrition(member.id)

  return (
    <div className="space-y-6">
      <MemberIntakeHistory memberId={member.id} plan={plans?.find((plan) => plan.active) ?? null} />
      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-text-primary">Haftalık beslenme albümü</h2>
        <WeeklyNutritionAlbum source={weekly} />
      </section>
    </div>
  )
}

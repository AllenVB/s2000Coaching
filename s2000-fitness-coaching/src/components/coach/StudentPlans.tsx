import { useState } from 'react'
import { View } from 'react-native'

import { CardioPlans, NutritionPlans, TrainingPlans } from '@/components/coach/PlanKinds'
import { TrainingPlanDays } from '@/components/PlanViews'
import { Eyebrow, Segmented } from '@/components/ui'
import { useStudentOwnPlans } from '@/lib/coachQueries'
import { space } from '@/lib/theme'

type Kind = 'antrenman' | 'beslenme' | 'kardiyo'

/**
 * The student's plans (website: StudentPlansTab): make one from a template, edit it, make it active, tell the student
 * what changed. The student's own programmes (made in the app) are shown read only underneath, as on the website.
 */
export function StudentPlans({ memberId }: { memberId: string }) {
  const [kind, setKind] = useState<Kind>('antrenman')
  const own = useStudentOwnPlans(memberId)
  return (
    <View style={{ gap: space.lg }}>
      <Segmented
        options={[
          { value: 'antrenman', label: 'Antrenman' },
          { value: 'beslenme', label: 'Beslenme' },
          { value: 'kardiyo', label: 'Kardiyo' },
        ]}
        value={kind}
        onChange={setKind}
      />
      {kind === 'antrenman' ? <TrainingPlans memberId={memberId} /> : null}
      {kind === 'beslenme' ? <NutritionPlans memberId={memberId} /> : null}
      {kind === 'kardiyo' ? <CardioPlans memberId={memberId} /> : null}
      {kind === 'antrenman' && own.data && own.data.length > 0 ? (
        <View style={{ gap: space.md }}>
          <Eyebrow>Öğrencinin kendi programları</Eyebrow>
          {own.data.map((plan) => (
            <TrainingPlanDays key={plan.id} plan={plan} />
          ))}
        </View>
      ) : null}
    </View>
  )
}

import { useState } from 'react'
import { View } from 'react-native'

import { ChipRow } from '@/components/LogParts'
import { CardioPlanView, NutritionPlanView, TrainingPlanDays } from '@/components/PlanViews'
import { Body, Chip, Empty, ErrorText, Eyebrow, Loading, Segmented } from '@/components/ui'
import { useStudentCardioPlans, useStudentNutritionPlans, useStudentOwnPlans, useStudentTrainingPlans } from '@/lib/coachQueries'
import { space } from '@/lib/theme'

type Kind = 'antrenman' | 'beslenme' | 'kardiyo'

/** Picks one plan of a list: the active one first, the rest by name; "(aktif)" marks the one the student sees. */
function PlanPicker<T extends { id: string; name: string; active: boolean }>({ plans, chosen, onChoose }: { plans: T[]; chosen: string | null; onChoose: (id: string) => void }) {
  if (plans.length < 2) return null
  return (
    <ChipRow label="Plan">
      {plans.map((plan) => (
        <Chip key={plan.id} label={plan.active ? `${plan.name} (aktif)` : plan.name} selected={plan.id === chosen} onPress={() => onChoose(plan.id)} />
      ))}
    </ChipRow>
  )
}

function ordered<T extends { active: boolean; name: string }>(plans: T[] | undefined): T[] {
  return [...(plans ?? [])].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'tr'))
}

/**
 * The student's plans, read only (website: StudentPlansTab). Building and changing a plan is the website panel's
 * drag-and-drop editor; here the coach checks what the student has.
 */
export function StudentPlans({ memberId }: { memberId: string }) {
  const [kind, setKind] = useState<Kind>('antrenman')
  const [picked, setPicked] = useState<Record<Kind, string | null>>({ antrenman: null, beslenme: null, kardiyo: null })
  const training = useStudentTrainingPlans(memberId)
  const nutrition = useStudentNutritionPlans(memberId)
  const cardio = useStudentCardioPlans(memberId)
  const own = useStudentOwnPlans(memberId)
  const query = kind === 'antrenman' ? training : kind === 'beslenme' ? nutrition : cardio
  const choose = (id: string) => setPicked((current) => ({ ...current, [kind]: id }))

  const trainingPlans = ordered(training.data)
  const nutritionPlans = ordered(nutrition.data)
  const cardioPlans = ordered(cardio.data)
  const pick = <T extends { id: string }>(plans: T[]) => plans.find((plan) => plan.id === picked[kind]) ?? plans[0]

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
      <Body muted>Plan hazırlamak ve değiştirmek web sitesindeki yönetim panelinde; burada öğrencinin planlarını görürsün.</Body>
      {query.isLoading ? <Loading /> : null}
      {query.isError ? <ErrorText>{query.error.message}</ErrorText> : null}
      {kind === 'antrenman' && training.data ? (
        trainingPlans.length === 0 ? (
          <Empty title="Antrenman planı yok" />
        ) : (
          <>
            <PlanPicker plans={trainingPlans} chosen={pick(trainingPlans).id} onChoose={choose} />
            <TrainingPlanDays plan={pick(trainingPlans)} />
          </>
        )
      ) : null}
      {kind === 'beslenme' && nutrition.data ? (
        nutritionPlans.length === 0 ? (
          <Empty title="Beslenme planı yok" />
        ) : (
          <>
            <PlanPicker plans={nutritionPlans} chosen={pick(nutritionPlans).id} onChoose={choose} />
            <NutritionPlanView plan={pick(nutritionPlans)} />
          </>
        )
      ) : null}
      {kind === 'kardiyo' && cardio.data ? (
        cardioPlans.length === 0 ? (
          <Empty title="Kardiyo planı yok" />
        ) : (
          <>
            <PlanPicker plans={cardioPlans} chosen={pick(cardioPlans).id} onChoose={choose} />
            <CardioPlanView plan={pick(cardioPlans)} />
          </>
        )
      ) : null}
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

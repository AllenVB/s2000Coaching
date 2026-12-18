import { useState } from 'react'
import { View } from 'react-native'

import { ExerciseCatalogue } from '@/components/coach/ExerciseCatalogue'
import { CardioPlans, NutritionPlans, TrainingPlans } from '@/components/coach/PlanKinds'
import { Body, Eyebrow, Screen, Segmented, Title } from '@/components/ui'
import { space } from '@/lib/theme'

const SECTIONS = [
  { value: 'antrenman', label: 'Antrenman' },
  { value: 'beslenme', label: 'Beslenme' },
  { value: 'kardiyo', label: 'Kardiyo' },
  { value: 'hareketler', label: 'Hareket' },
] as const

type Section = (typeof SECTIONS)[number]['value']

/**
 * "Planlar" (website: PlansPage): the template libraries the coach builds once and gives to students, and the exercise
 * catalogue. A student's own plans are in the student's file.
 */
export default function PlansPage() {
  const [section, setSection] = useState<Section>('antrenman')
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Yönetim</Eyebrow>
        <Title>Planlar</Title>
        <Body muted>Şablonları bir kez hazırla, istediğin öğrencilere kendi kopyası olarak ver. Öğrenciye özel planlar öğrencinin dosyasında.</Body>
      </View>
      <Segmented options={[...SECTIONS]} value={section} onChange={setSection} />
      {section === 'antrenman' ? <TrainingPlans /> : null}
      {section === 'beslenme' ? <NutritionPlans /> : null}
      {section === 'kardiyo' ? <CardioPlans /> : null}
      {section === 'hareketler' ? <ExerciseCatalogue /> : null}
    </Screen>
  )
}

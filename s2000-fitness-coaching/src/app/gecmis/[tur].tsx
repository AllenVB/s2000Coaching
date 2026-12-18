import { Redirect, Stack, useLocalSearchParams } from 'expo-router'

import { ActivityHistory, IntakeHistory } from '@/components/DailyLogs'
import { HealthGate } from '@/components/HealthConsentCard'
import { isLogKind, type LogKind } from '@/components/LogParts'
import { MealPhotoList } from '@/components/MealPhotos'
import { Eyebrow, Page } from '@/components/ui'
import { WeeklyNutritionAlbum } from '@/components/WeeklyNutrition'
import { WorkoutHistory } from '@/components/WorkoutHistory'
import { useAuth } from '@/lib/auth'
import { homeOf } from '@/lib/session'

const TITLES: Record<LogKind, string> = { antrenman: 'Antrenman geçmişi', beslenme: 'Beslenme geçmişi', kardiyo: 'Adım ve kardiyo geçmişi' }

/** "Geçmiş verilerim": what was entered before, each entry to correct or delete. */
export default function LogHistory() {
  const { tur } = useLocalSearchParams<{ tur: string }>()
  const { session } = useAuth()
  if (session === undefined) return null
  if (session?.role !== 'member') return <Redirect href={homeOf(session)} />
  const kind: LogKind = isLogKind(tur) ? tur : 'antrenman'
  return (
    <Page>
      <Stack.Screen options={{ title: TITLES[kind] }} />
      {kind === 'antrenman' ? <WorkoutHistory /> : null}
      {kind === 'beslenme' ? (
        <HealthGate>
          <IntakeHistory />
          <Eyebrow>Öğün fotoğraflarım</Eyebrow>
          <MealPhotoList />
          <Eyebrow>Haftalık özet ve fotoğraf</Eyebrow>
          <WeeklyNutritionAlbum />
        </HealthGate>
      ) : null}
      {kind === 'kardiyo' ? (
        <HealthGate>
          <ActivityHistory />
        </HealthGate>
      ) : null}
    </Page>
  )
}

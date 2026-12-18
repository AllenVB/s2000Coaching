import { Redirect, Stack, useLocalSearchParams } from 'expo-router'

import { ActivityEntry, IntakeEntry } from '@/components/DailyLogs'
import { HealthGate } from '@/components/HealthConsentCard'
import { isLogKind, type LogKind } from '@/components/LogParts'
import { MealPhotoList, MealPhotoUpload } from '@/components/MealPhotos'
import { Page } from '@/components/ui'
import { WorkoutEntry } from '@/components/WorkoutEntry'
import { useAuth } from '@/lib/auth'
import { homeOf } from '@/lib/session'

const TITLES: Record<LogKind, string> = { antrenman: 'Antrenmanı gir', beslenme: 'Beslenmeyi gir', kardiyo: 'Adım ve kardiyo' }

/**
 * Today's (or a chosen day's) entry: a workout set by set, the day's food and water, or steps and cardio. Food and
 * cardio are health data, so they need the member's explicit consent; a workout does not (as on the website).
 */
export default function LogEntry() {
  const { tur, gun, tarih } = useLocalSearchParams<{ tur: string; gun?: string; tarih?: string }>()
  const { session } = useAuth()
  if (session === undefined) return null
  if (session?.role !== 'member') return <Redirect href={homeOf(session)} />
  const kind: LogKind = isLogKind(tur) ? tur : 'antrenman'
  return (
    <Page>
      <Stack.Screen options={{ title: TITLES[kind] }} />
      {kind === 'antrenman' ? <WorkoutEntry initialDayId={gun} initialDate={tarih} /> : null}
      {kind === 'beslenme' ? (
        <HealthGate>
          <IntakeEntry initialDate={tarih} />
          <MealPhotoUpload />
          <MealPhotoList limit={12} />
        </HealthGate>
      ) : null}
      {kind === 'kardiyo' ? (
        <HealthGate>
          <ActivityEntry initialDate={tarih} />
        </HealthGate>
      ) : null}
    </Page>
  )
}

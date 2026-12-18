import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/tabs'

import { tabScreenOptions } from '@/components/tabs'
import { useAuth } from '@/lib/auth'
import { useCoachUnread } from '@/lib/coachQueries'
import { homeOf } from '@/lib/session'

/**
 * The coach's area, after the website's panel: Panel, Öğrenciler (each student's file), Mesajlar, Randevu, Profil.
 * Building plans and the sales pages stay on the website (no prices or payments in the store app).
 */
export default function CoachLayout() {
  const { session } = useAuth()
  const unread = useCoachUnread()
  if (session === undefined) return null
  if (session?.role !== 'coach') return <Redirect href={homeOf(session)} />
  const badge = unread.data?.unread ?? 0
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Panel' }} />
      <Tabs.Screen name="ogrenciler" options={{ title: 'Öğrenciler' }} />
      {/* Text-only bar: unread messages show as a dot in the label. */}
      <Tabs.Screen name="mesajlar" options={{ title: 'Mesajlar', tabBarLabel: badge > 0 ? 'Mesajlar •' : 'Mesajlar' }} />
      <Tabs.Screen name="randevular" options={{ title: 'Randevu' }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil' }} />
    </Tabs>
  )
}

import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/tabs'

import { tabScreenOptions } from '@/components/tabs'
import { useAuth } from '@/lib/auth'
import { useUnreadMessages } from '@/lib/inboxQueries'
import { useMemberProfileSync } from '@/lib/queries'
import { homeOf } from '@/lib/session'

/**
 * The student's area, laid out as the website's member menu: Ana Menü, Planlarım, Ölçümler, Mesajlar, Profil. Own
 * programmes and the calculators stay in the area (the bar stays visible) and open from Ana Menü and Planlarım.
 * Anyone else (signed out, or the coach) is sent where they belong.
 */
export default function MemberLayout() {
  const { session } = useAuth()
  const unread = useUnreadMessages()
  // Picks up what changed on the website (the coach's edits, a consent given there) while the app is open.
  useMemberProfileSync()
  if (session === undefined) return null
  if (session?.role !== 'member') return <Redirect href={homeOf(session)} />
  const badge = unread.data?.unread ?? 0
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Ana Menü' }} />
      <Tabs.Screen name="planlar" options={{ title: 'Planlarım' }} />
      <Tabs.Screen name="olcumler" options={{ title: 'Ölçümler' }} />
      {/* The bar has text only (no icons, where a badge would sit), so unread messages show as a dot in the label. */}
      <Tabs.Screen name="mesajlar" options={{ title: 'Mesajlar', tabBarLabel: badge > 0 ? 'Mesajlar •' : 'Mesajlar' }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil' }} />
      <Tabs.Screen name="program" options={{ href: null, title: 'Programlarım' }} />
      <Tabs.Screen name="hesapla" options={{ href: null, title: 'Hesapla' }} />
    </Tabs>
  )
}

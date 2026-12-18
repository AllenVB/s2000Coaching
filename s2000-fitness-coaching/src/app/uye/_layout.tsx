import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/tabs'

import { ChartIcon, ChatIcon, DumbbellIcon, HomeIcon, UserIcon } from '@/components/icons'
import { TabBar } from '@/components/TabBar'
import { tabScreenOptions } from '@/components/tabs'
import { useAuth } from '@/lib/auth'
import { useUnreadMessages } from '@/lib/inboxQueries'
import { useMemberProfileSync } from '@/lib/queries'
import { homeOf } from '@/lib/session'

/**
 * The student's area, laid out as the website's phone menu: Planlar, Ölçüm, Ana Menü (raised, in the middle),
 * Mesajlar, Profil. Own programmes and the calculators stay in the area (the bar stays visible) and open from Ana Menü
 * and Planlarım.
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
    <Tabs
      screenOptions={tabScreenOptions}
      tabBar={(props) => (
        <TabBar
          {...props}
          items={[
            { name: 'planlar', label: 'Planlar', icon: DumbbellIcon },
            { name: 'olcumler', label: 'Ölçüm', icon: ChartIcon },
            { name: 'index', label: 'Ana Menü', icon: HomeIcon, center: true },
            { name: 'mesajlar', label: 'Mesajlar', icon: ChatIcon, badge },
            { name: 'profil', label: 'Profil', icon: UserIcon },
          ]}
        />
      )}
    >
      <Tabs.Screen name="index" options={{ title: 'Ana Menü' }} />
      <Tabs.Screen name="planlar" options={{ title: 'Planlarım' }} />
      <Tabs.Screen name="olcumler" options={{ title: 'Ölçümler' }} />
      <Tabs.Screen name="mesajlar" options={{ title: 'Mesajlar' }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil' }} />
      <Tabs.Screen name="program" options={{ href: null, title: 'Programlarım' }} />
      <Tabs.Screen name="hesapla" options={{ href: null, title: 'Hesapla' }} />
    </Tabs>
  )
}

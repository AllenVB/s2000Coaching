import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/tabs'

import { ChatIcon, DumbbellIcon, GlobeIcon, HomeIcon, UsersIcon } from '@/components/icons'
import { TabBar } from '@/components/TabBar'
import { tabScreenOptions } from '@/components/tabs'
import { useAuth } from '@/lib/auth'
import { useCoachUnread } from '@/lib/coachQueries'
import { homeOf } from '@/lib/session'

/**
 * The coach's area, after the website's panel and its phone tab bar: Panel (with Randevular), Öğrenci, Plan, Mesaj, Site
 * (with the coach's account). The website's Satış tab stays there (no prices or payments in the store app).
 */
export default function CoachLayout() {
  const { session } = useAuth()
  const unread = useCoachUnread()
  if (session === undefined) return null
  if (session?.role !== 'coach') return <Redirect href={homeOf(session)} />
  const badge = unread.data?.unread ?? 0
  return (
    <Tabs
      screenOptions={tabScreenOptions}
      tabBar={(props) => (
        <TabBar
          {...props}
          items={[
            { name: 'index', label: 'Panel', icon: HomeIcon },
            { name: 'ogrenciler', label: 'Öğrenci', icon: UsersIcon },
            { name: 'planlar', label: 'Plan', icon: DumbbellIcon },
            { name: 'mesajlar', label: 'Mesaj', icon: ChatIcon, badge },
            { name: 'site', label: 'Site', icon: GlobeIcon },
          ]}
        />
      )}
    >
      <Tabs.Screen name="index" options={{ title: 'Panel' }} />
      <Tabs.Screen name="ogrenciler" options={{ title: 'Öğrenciler' }} />
      <Tabs.Screen name="planlar" options={{ title: 'Planlar' }} />
      <Tabs.Screen name="mesajlar" options={{ title: 'Mesajlar' }} />
      <Tabs.Screen name="site" options={{ title: 'Site' }} />
      {/* Opened from Panel, as on the website. */}
      <Tabs.Screen name="randevular" options={{ href: null, title: 'Randevular' }} />
    </Tabs>
  )
}

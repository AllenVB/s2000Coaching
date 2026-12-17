import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/tabs'

import { tabScreenOptions } from '@/components/tabs'
import { useAuth } from '@/lib/auth'
import { homeOf } from '@/lib/session'

/**
 * The open part of the app, for anyone without an account: the home page, the programme builder, the calculators.
 * Everything can be looked at here; anything that would save asks for an account first. Signed in, the member and
 * the coach go to their own areas.
 */
export default function OpenLayout() {
  const { session } = useAuth()
  if (session === undefined) return null
  if (session) return <Redirect href={homeOf(session)} />
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Ana Sayfa' }} />
      <Tabs.Screen name="program" options={{ title: 'Program' }} />
      <Tabs.Screen name="hesapla" options={{ title: 'Hesapla' }} />
      <Tabs.Screen name="hesap" options={{ title: 'Hesap' }} />
    </Tabs>
  )
}

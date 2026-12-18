import { router, type Href } from 'expo-router'
import { useEffect } from 'react'

import { useAuth } from '@/lib/auth'
import { refreshPushToken } from '@/lib/push'
import { loadNotifications, pushAvailable } from '@/lib/pushDevice'
import { pushPathOf, routeOfPush } from '@/lib/pushLinks'

/**
 * Opens the screen a tapped notification points at (also when the tap started the app), shows a notification that
 * arrives while the app is open, and sends a changed device token again. Renders nothing; does nothing in Expo Go.
 */
export function PushListener() {
  const { session } = useAuth()
  const role = session?.role
  const sessionToken = session?.token

  useEffect(() => {
    if (!pushAvailable || !role) return
    let active = true
    let remove: (() => void) | undefined
    void loadNotifications().then(async (Notifications) => {
      if (!active) return
      Notifications.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
      })
      const open = (response: Parameters<typeof pushPathOf>[0]) => {
        const path = pushPathOf(response)
        if (path) router.push(routeOfPush(path, role) as Href)
      }
      const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
        open(response)
        void Notifications.clearLastNotificationResponseAsync()
      })
      remove = () => subscription.remove()
      // The tap that opened the app: handled once, then forgotten.
      const first = await Notifications.getLastNotificationResponseAsync()
      if (first && active) {
        open(first)
        await Notifications.clearLastNotificationResponseAsync()
      }
    })
    return () => {
      active = false
      remove?.()
    }
  }, [role])

  // Once per sign-in (the session token), not on every profile update.
  useEffect(() => {
    if (!pushAvailable || !role || !sessionToken) return
    refreshPushToken(role, sessionToken).catch(() => undefined)
  }, [role, sessionToken])

  return null
}

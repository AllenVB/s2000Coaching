import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

/**
 * What only the app needs, set up once: light status-bar text over the dark pages, and a tapped notification opening
 * the page it is about (the server puts the path in the notification as `url`). Renders nothing.
 */
export function NativeBridge() {
  const navigate = useNavigate()

  useEffect(() => {
    let removed = false
    const cleanups: (() => void)[] = []
    // A plugin that fails (an old app build without it) must not take the pages down with it.
    void (async () => {
      const [{ StatusBar, Style }, { PushNotifications }] = await Promise.all([
        import('@capacitor/status-bar'),
        import('@capacitor/push-notifications'),
      ])
      await StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined)
      const tapped = await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        const url = action.notification.data?.url
        // Only paths inside the app: a notification never sends the member to another site.
        if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) {
          navigate(url)
        }
      })
      if (removed) void tapped.remove()
      else cleanups.push(() => void tapped.remove())
    })().catch(() => undefined)
    return () => {
      removed = true
      cleanups.forEach((cleanup) => cleanup())
    }
  }, [navigate])

  return null
}

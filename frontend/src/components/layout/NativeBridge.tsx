import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

import { applyShortcuts, shortcutUrl } from '@/lib/appShortcuts'

/**
 * What only the app needs, set up once: light status-bar text over the dark pages, the tab bar stepping aside while
 * the keyboard is up, a tapped notification opening the page it is about (the server puts the path in the
 * notification as `url`, a phone reminder as `extra.url`), the icon's quick actions, and on Android the back button.
 * Renders nothing.
 */
export function NativeBridge() {
  const navigate = useNavigate()

  useEffect(() => {
    let removed = false
    const cleanups: (() => void)[] = []
    // A plugin that fails (an old app build without it) must not take the pages down with it.
    void (async () => {
      const [{ StatusBar, Style }, { PushNotifications }, { Keyboard }, { App }] = await Promise.all([
        import('@capacitor/status-bar'),
        import('@capacitor/push-notifications'),
        import('@capacitor/keyboard'),
        import('@capacitor/app'),
      ])
      // Android's back button (or gesture): an open dialog closes first, the way Escape closes it on a computer; then
      // the previous page; on the first page the app goes to the background rather than quitting, as Android apps do.
      const back = await App.addListener('backButton', ({ canGoBack }) => {
        if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        } else if (canGoBack) {
          navigate(-1)
        } else {
          void App.minimizeApp()
        }
      })
      cleanups.push(() => void back.remove())
      await StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined)
      // While typing, the bottom tab bar would sit on the keyboard and cover the form; it steps aside (see index.css).
      const shown = await Keyboard.addListener('keyboardWillShow', () => document.documentElement.classList.add('keyboard-open'))
      const hidden = await Keyboard.addListener('keyboardWillHide', () => document.documentElement.classList.remove('keyboard-open'))
      cleanups.push(() => void shown.remove(), () => void hidden.remove())
      const tapped = await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        const url = action.notification.data?.url
        // Only paths inside the app: a notification never sends the member to another site.
        if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) {
          navigate(url)
        }
      })
      if (removed) void tapped.remove()
      else cleanups.push(() => void tapped.remove())

      // A reminder the phone gave by itself (lib/localReminders): same rule, its page is in `extra.url`.
      const { LocalNotifications } = await import('@capacitor/local-notifications')
      const reminded = await LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
        const url = (action.notification.extra as { url?: unknown } | undefined)?.url
        if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) {
          navigate(url)
        }
      })
      if (removed) void reminded.remove()
      else cleanups.push(() => void reminded.remove())

      // The quick actions on a long press of the icon: put them there (or not), and open the page one stands for.
      void applyShortcuts()
      const { AppShortcuts } = await import('@capawesome/capacitor-app-shortcuts')
      const shortcut = await AppShortcuts.addListener('click', ({ shortcutId }) => {
        const url = shortcutUrl(shortcutId)
        if (url) navigate(url)
      })
      if (removed) void shortcut.remove()
      else cleanups.push(() => void shortcut.remove())
    })().catch(() => undefined)
    return () => {
      removed = true
      cleanups.forEach((cleanup) => cleanup())
    }
  }, [navigate])

  return null
}

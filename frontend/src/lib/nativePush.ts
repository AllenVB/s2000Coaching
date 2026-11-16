/**
 * The app's notifications through Apple (APNs), via Capacitor's push plugin. Loaded only inside the app.
 * The device token is kept on the phone so it can be handed back to the server (sign-out, turning them off).
 */
const TOKEN_KEY = 's2000.nativePushToken'

export function storedNativeToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function storeNativeToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Private storage off: the switch simply shows "off" next time.
  }
}

export class PermissionDeniedError extends Error {}

/** Asks for permission (only the first time iOS shows the question) and returns the token Apple gives this phone. */
export async function registerNativePush(): Promise<string> {
  const { PushNotifications } = await import('@capacitor/push-notifications')
  let permission = await PushNotifications.checkPermissions()
  if (permission.receive === 'prompt' || permission.receive === 'prompt-with-rationale') {
    permission = await PushNotifications.requestPermissions()
  }
  if (permission.receive !== 'granted') {
    throw new PermissionDeniedError('Bildirim izni verilmedi. iPhone Ayarlar → Bildirimler bölümünden açabilirsin.')
  }
  return new Promise<string>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('Apple bildirim kaydı yanıt vermedi, tekrar dene.')), 15_000)
    void (async () => {
      const done = await PushNotifications.addListener('registration', (token) => {
        window.clearTimeout(timeout)
        void done.remove()
        void failed.remove()
        resolve(token.value)
      })
      const failed = await PushNotifications.addListener('registrationError', (error) => {
        window.clearTimeout(timeout)
        void done.remove()
        void failed.remove()
        reject(new Error(error.error || 'Bildirim kaydı yapılamadı.'))
      })
      await PushNotifications.register()
    })()
  })
}

/** Whether iOS currently allows this app's notifications (the member may have turned them off in Settings). */
export async function nativePermissionDenied(): Promise<boolean> {
  const { PushNotifications } = await import('@capacitor/push-notifications')
  return (await PushNotifications.checkPermissions()).receive === 'denied'
}

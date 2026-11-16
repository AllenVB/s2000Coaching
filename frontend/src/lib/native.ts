import { Capacitor } from '@capacitor/core'

/**
 * True inside the iOS app (the same pages, carried in the app by Capacitor), false in a browser. The app is for
 * members: it opens on their area, sells nothing (store rules), and uses Apple's notifications instead of Web Push.
 */
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform()
}

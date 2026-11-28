import { badgeEnabled } from '@/lib/deviceSettings'
import { isNativeApp } from '@/lib/native'

/**
 * The number on the app icon: the member's unread notifications. The server sets it on each notification (so it is
 * right while the app is closed); the app corrects it whenever it knows better, e.g. after the bell was read.
 */
export async function setAppBadge(count: number): Promise<void> {
  if (!isNativeApp()) return
  try {
    const { Badge } = await import('@capawesome/capacitor-badge')
    if (!badgeEnabled() || count <= 0) {
      await Badge.clear()
      return
    }
    await Badge.set({ count: Math.min(count, 999) })
  } catch {
    // A phone or launcher without icon numbers: nothing to do.
  }
}

export async function clearAppBadge(): Promise<void> {
  if (!isNativeApp()) return
  try {
    const { Badge } = await import('@capawesome/capacitor-badge')
    await Badge.clear()
  } catch {
    // Nothing to clear.
  }
}

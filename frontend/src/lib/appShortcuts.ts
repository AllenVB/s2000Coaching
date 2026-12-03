import { shortcutsEnabled } from '@/lib/deviceSettings'
import { isNativeApp } from '@/lib/native'

/**
 * The quick actions a long press on the app icon offers. Each opens a page of the member area; signed out, that page
 * sends the member to sign in first.
 */
export const SHORTCUTS = [
  { id: 'antrenman', title: 'Bugünkü antrenman', url: '/uye/planlarim?sekme=antrenman', iosIcon: 'flame.fill', androidIcon: 'ic_menu_today' },
  { id: 'ogun', title: 'Öğün fotoğrafı ekle', url: '/uye/planlarim?sekme=beslenme&gorunum=gir', iosIcon: 'camera.fill', androidIcon: 'ic_menu_camera' },
  { id: 'mesaj', title: 'Koçuna yaz', url: '/uye/mesajlar', iosIcon: 'bubble.left.fill', androidIcon: 'ic_dialog_email' },
] as const

export function shortcutUrl(id: string): string | null {
  return SHORTCUTS.find((shortcut) => shortcut.id === id)?.url ?? null
}

/** Puts the actions on the icon, or takes them off, as the member chose. */
export async function applyShortcuts(): Promise<void> {
  if (!isNativeApp()) return
  try {
    const { AppShortcuts } = await import('@capawesome/capacitor-app-shortcuts')
    if (!shortcutsEnabled()) {
      await AppShortcuts.clear()
      return
    }
    await AppShortcuts.set({
      shortcuts: SHORTCUTS.map(({ id, title, iosIcon, androidIcon }) => ({ id, title, iosIcon, androidIcon })),
    })
  } catch {
    // An older app build without the plugin: no quick actions, nothing else changes.
  }
}

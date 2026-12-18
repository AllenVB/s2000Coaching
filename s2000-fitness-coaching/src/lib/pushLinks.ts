import { appRouteOf } from '@/lib/inbox'

/**
 * Where a tapped phone notification leads. The server sends the website's path ("/uye/mesajlar?sekme=randevu",
 * "/yonetim/ogrenciler/<id>/form-kontrol"); on iOS it sits at the top of Apple's payload, on Android in Firebase's data.
 */
export interface TappedNotification {
  notification: {
    request: {
      content: { data?: Record<string, unknown> | null }
      trigger?: unknown
    }
  }
}

export function pushPathOf(response: TappedNotification): string | null {
  const { content, trigger } = response.notification.request
  const fromTrigger = trigger as { payload?: Record<string, unknown>; remoteMessage?: { data?: Record<string, unknown> } } | null | undefined
  const candidates = [content.data?.url, fromTrigger?.payload?.url, fromTrigger?.remoteMessage?.data?.url]
  const found = candidates.find((value): value is string => typeof value === 'string' && value.startsWith('/'))
  return found ?? null
}

/** The coach's website paths, as the app's screens. Sales and settings have no screen in the app: the panel opens. */
export function coachRouteOf(linkPath: string): string {
  const [path, query = ''] = linkPath.split('?')
  const student = /^\/yonetim\/ogrenciler\/([0-9a-fA-F-]{36})(?:\/([a-z-]+))?/.exec(path)
  if (student) {
    const section = student[2] === 'form-kontrol' ? 'form' : null
    return section ? `/ogrenci/${student[1]}?bolum=${section}` : `/ogrenci/${student[1]}`
  }
  const messageFrom = /(?:^|&)uye=([0-9a-fA-F-]{36})/.exec(query)?.[1]
  if (path.startsWith('/yonetim/mesajlar')) return messageFrom ? `/ogrenci/${messageFrom}?bolum=mesaj` : '/koc/mesajlar'
  if (path.startsWith('/yonetim/randevular')) return '/koc/randevular'
  return '/koc'
}

/** The app screen for a notification's path, for whoever is signed in. */
export function routeOfPush(linkPath: string, role: 'member' | 'coach'): string {
  return role === 'coach' ? coachRouteOf(linkPath) : appRouteOf(linkPath)
}

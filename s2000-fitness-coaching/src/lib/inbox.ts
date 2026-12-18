/**
 * Plain helpers for the member's messages, appointments and notifications. Times are shown as the clock reads in
 * Türkiye (UTC+3 all year), where the coach and the members are, whatever zone the phone is set to.
 */
const TURKEY_OFFSET_MS = 3 * 60 * 60 * 1000
const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

/** Most characters one message can have; the server enforces the same. */
export const MAX_MESSAGE_LENGTH = 4000

/** The ready-made openings of a message to the coach (no payment topic: the store apps may not point to paying). */
export const MESSAGE_TOPICS = [
  { label: 'Antrenman sorusu', draft: 'Antrenmanla ilgili bir sorum var: ' },
  { label: 'Beslenme sorusu', draft: 'Beslenmeyle ilgili bir sorum var: ' },
  { label: 'İstek / şikayet', draft: 'Programla ilgili isteğim / şikayetim: ' },
  { label: 'Üyelik sorusu', draft: 'Üyeliğimle ilgili bir sorum var: ' },
] as const

function turkeyClock(instant: string): Date {
  return new Date(new Date(instant).getTime() + TURKEY_OFFSET_MS)
}

/** "Perşembe, 19 Kasım" */
export function slotDay(instant: string): string {
  const clock = turkeyClock(instant)
  return `${WEEKDAYS[clock.getUTCDay()]}, ${clock.getUTCDate()} ${MONTHS[clock.getUTCMonth()]}`
}

/** "10:30" */
export function slotTime(instant: string): string {
  return turkeyClock(instant).toISOString().slice(11, 16)
}

/** Slots under their day, in the order they came (soonest first). */
export function byDay<T extends { startsAt: string }>(slots: T[]): { day: string; slots: T[] }[] {
  const groups: { day: string; slots: T[] }[] = []
  for (const slot of slots) {
    const day = slotDay(slot.startsAt)
    const last = groups[groups.length - 1]
    if (last && last.day === day) last.slots.push(slot)
    else groups.push({ day, slots: [slot] })
  }
  return groups
}

/** Only an https address becomes a link; anything else ("WhatsApp'tan arayacağım") is shown as text. */
export function isWebLink(value: string | null | undefined): value is string {
  return value != null && /^https:\/\/\S+$/i.test(value.trim())
}

/** What is wrong with a form-check request before it is sent, or null when it can go. */
export function formCheckError(exerciseName: string, videoUrl: string): string | null {
  if (!exerciseName.trim()) return 'Hangi hareket olduğunu yaz.'
  if (exerciseName.trim().length > 120) return 'Hareket adı en fazla 120 karakter olabilir.'
  if (!/^https?:\/\/\S+$/i.test(videoUrl.trim())) return 'Videonun bağlantısını yapıştır (https://… ile başlar).'
  return null
}

/** A YouTube clip's address from its id, starting where the member set it to. */
export function youtubeUrl(video: { id: string; startSeconds: number }): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}${video.startSeconds ? `&t=${video.startSeconds}s` : ''}`
}

export type AppRoute =
  | '/uye'
  | '/uye/planlar'
  | '/uye/olcumler'
  | '/uye/profil'
  | '/uye/mesajlar'
  | '/uye/mesajlar?sekme=form'
  | '/uye/mesajlar?sekme=randevu'

/**
 * Where a notification opens in the app. The server writes the website's address ("/uye/mesajlar?sekme=form",
 * "/uye/olcumlerim?sekme=aylik"); the app's screens have their own, so each is mapped, and anything unknown opens the
 * home screen rather than a dead end.
 */
export function appRouteOf(linkPath: string): AppRoute {
  const [path, query = ''] = linkPath.split('?')
  // Read by hand: React Native's URLSearchParams does not implement get() on every version.
  const tab = /(?:^|&)sekme=([^&]*)/.exec(query)?.[1] ?? null
  if (path.startsWith('/uye/mesajlar') || path.startsWith('/uye/form-kontrol')) {
    if (tab === 'form' || path.startsWith('/uye/form-kontrol')) return '/uye/mesajlar?sekme=form'
    if (tab === 'randevu') return '/uye/mesajlar?sekme=randevu'
    return '/uye/mesajlar'
  }
  if (path.startsWith('/uye/olcum') || path.startsWith('/uye/fotograflar') || path.startsWith('/uye/verilerim')) return '/uye/olcumler'
  if (path.startsWith('/uye/planlarim') || path.startsWith('/uye/gunluk') || path.startsWith('/uye/programlarim')) return '/uye/planlar'
  if (path.startsWith('/uye/profil')) return '/uye/profil'
  return '/uye'
}

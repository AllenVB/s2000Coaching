import { isNativeApp } from '@/lib/native'

/**
 * Telling the member their rest is over. On the page: a short double beep (the start button is the tap a browser
 * needs before it lets a page make sound). In the app, also a notification scheduled for that moment, so a locked
 * phone in the pocket still says "next set". Every step is best effort: a refused permission or a missing plugin only
 * means the timer is quieter.
 */
const NOTIFICATION_ID = 7301
let audio: AudioContext | null = null

export function primeSound() {
  try {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Context) return
    audio ??= new Context()
    void audio.resume()
  } catch {
    audio = null
  }
}

export function beep() {
  if (!audio) return
  try {
    const now = audio.currentTime
    for (const offset of [0, 0.25]) {
      const tone = audio.createOscillator()
      const gain = audio.createGain()
      tone.frequency.value = 880
      gain.gain.setValueAtTime(0.0001, now + offset)
      gain.gain.exponentialRampToValueAtTime(0.25, now + offset + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18)
      tone.connect(gain).connect(audio.destination)
      tone.start(now + offset)
      tone.stop(now + offset + 0.2)
    }
  } catch {
    // No sound, then.
  }
}

export async function scheduleRestEnd(endsAt: number, exerciseName: string | undefined) {
  if (!isNativeApp()) return
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    let permission = await LocalNotifications.checkPermissions()
    if (permission.display === 'prompt' || permission.display === 'prompt-with-rationale') {
      permission = await LocalNotifications.requestPermissions()
    }
    if (permission.display !== 'granted') return
    await LocalNotifications.cancel({ notifications: [{ id: NOTIFICATION_ID }] })
    await LocalNotifications.schedule({
      notifications: [
        {
          id: NOTIFICATION_ID,
          title: 'Dinlenme bitti',
          body: exerciseName ? `Sıradaki set: ${exerciseName}` : 'Sıradaki sete geç.',
          schedule: { at: new Date(endsAt), allowWhileIdle: true },
        },
      ],
    })
  } catch {
    // The page's own countdown and beep still work.
  }
}

export async function cancelRestEnd() {
  if (!isNativeApp()) return
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    await LocalNotifications.cancel({ notifications: [{ id: NOTIFICATION_ID }] })
  } catch {
    // Nothing was scheduled.
  }
}

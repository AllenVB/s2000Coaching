import type { ReminderSettings } from '@/lib/deviceSettings'
import { isNativeApp } from '@/lib/native'

/**
 * Reminders the phone gives by itself, at the times the member picked: training on the chosen days, the day's meals
 * and water. No server is involved and nothing about the member's health is in them; tapping one opens the page to
 * fill in (NativeBridge reads `extra.url`).
 */

/** Every id this module may use, so turning one off cancels it whatever it was set to before. */
const WORKOUT_BASE = 7400
const MEAL_ID = 7410
const WATER_ID = 7420
export const REMINDER_IDS = [1, 2, 3, 4, 5, 6, 7].map((day) => WORKOUT_BASE + day).concat(MEAL_ID, WATER_ID)

export interface ReminderNotification {
  id: number
  title: string
  body: string
  /** Capacitor's weekday: 1 = Sunday … 7 = Saturday; absent for every day. */
  schedule: { on: { weekday?: number; hour: number; minute: number }; allowWhileIdle: true }
  extra: { url: string }
}

function at(time: string) {
  const [hour, minute] = time.split(':').map(Number)
  return { hour, minute }
}

/** Our Monday-first day (1 = Monday … 7 = Sunday) as Capacitor's Sunday-first one. */
export const capacitorWeekday = (day: number) => (day % 7) + 1

/** What should be scheduled for these settings; pure, so it is easy to check. */
export function reminderNotifications(settings: ReminderSettings): ReminderNotification[] {
  const list: ReminderNotification[] = []
  if (settings.workout.enabled) {
    for (const day of settings.workout.days) {
      list.push({
        id: WORKOUT_BASE + day,
        title: 'Antrenman zamanı',
        body: 'Bugünkü antrenmanın seni bekliyor. Bitirince kilolarını girmeyi unutma.',
        schedule: { on: { weekday: capacitorWeekday(day), ...at(settings.workout.time) }, allowWhileIdle: true },
        extra: { url: '/uye/planlarim?sekme=antrenman' },
      })
    }
  }
  if (settings.meal.enabled) {
    list.push({
      id: MEAL_ID,
      title: 'Bugünün öğünleri',
      body: 'Öğün fotoğraflarını ve bugünkü beslenme kaydını eklemeyi unutma.',
      schedule: { on: at(settings.meal.time), allowWhileIdle: true },
      extra: { url: '/uye/planlarim?sekme=beslenme&gorunum=gir' },
    })
  }
  if (settings.water.enabled) {
    list.push({
      id: WATER_ID,
      title: 'Su molası',
      body: 'Bir bardak su iç; akşam bugün kaç litre içtiğini yazarsın.',
      schedule: { on: at(settings.water.time), allowWhileIdle: true },
      extra: { url: '/uye/planlarim?sekme=beslenme&gorunum=gir' },
    })
  }
  return list
}

export class ReminderPermissionError extends Error {}

/**
 * Replaces whatever reminders were scheduled with the ones these settings ask for. Asks for permission only when there
 * is something to schedule.
 */
export async function applyReminders(settings: ReminderSettings): Promise<void> {
  if (!isNativeApp()) return
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  await LocalNotifications.cancel({ notifications: REMINDER_IDS.map((id) => ({ id })) })
  const wanted = reminderNotifications(settings)
  if (wanted.length === 0) return
  let permission = await LocalNotifications.checkPermissions()
  if (permission.display === 'prompt' || permission.display === 'prompt-with-rationale') {
    permission = await LocalNotifications.requestPermissions()
  }
  if (permission.display !== 'granted') {
    throw new ReminderPermissionError('Bildirim izni yok. Telefonun ayarlarından bu uygulamaya bildirim izni ver.')
  }
  await LocalNotifications.schedule({ notifications: wanted })
}

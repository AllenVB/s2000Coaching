import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/native', () => ({ isNativeApp: () => false }))

const { capacitorWeekday, reminderNotifications, REMINDER_IDS } = await import('./localReminders')
const { DEFAULT_REMINDERS } = await import('./deviceSettings')

describe('local reminders', () => {
  it('schedules nothing while every reminder is off', () => {
    expect(reminderNotifications(DEFAULT_REMINDERS)).toEqual([])
  })

  it('turns Monday-first days into Capacitor’s Sunday-first ones', () => {
    expect(capacitorWeekday(1)).toBe(2) // Monday
    expect(capacitorWeekday(6)).toBe(7) // Saturday
    expect(capacitorWeekday(7)).toBe(1) // Sunday
  })

  it('gives each training day its own weekly reminder and the others one a day', () => {
    const list = reminderNotifications({
      workout: { enabled: true, time: '07:30', days: [1, 7] },
      meal: { enabled: true, time: '21:00' },
      water: { enabled: false, time: '14:00' },
    })
    expect(list.map((item) => item.id)).toEqual([7401, 7407, 7410])
    expect(list[0].schedule.on).toEqual({ weekday: 2, hour: 7, minute: 30 })
    expect(list[1].schedule.on).toEqual({ weekday: 1, hour: 7, minute: 30 })
    expect(list[2].schedule.on).toEqual({ hour: 21, minute: 0 })
    expect(list[2].extra.url).toBe('/uye/planlarim?sekme=beslenme&gorunum=gir')
    expect(list.every((item) => REMINDER_IDS.includes(item.id))).toBe(true)
  })
})

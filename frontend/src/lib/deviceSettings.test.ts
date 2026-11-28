import { beforeEach, describe, expect, it, vi } from 'vitest'

const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
})

const settings = await import('./deviceSettings')

describe('device settings', () => {
  beforeEach(() => store.clear())

  it('starts with the badge and shortcuts on, steps and reminders off', () => {
    expect(settings.badgeEnabled()).toBe(true)
    expect(settings.shortcutsEnabled()).toBe(true)
    expect(settings.stepsSetting()).toEqual({ enabled: false, lastSyncAt: null })
    expect(settings.reminderSettings()).toEqual(settings.DEFAULT_REMINDERS)
  })

  it('remembers what was turned off', () => {
    settings.setBadgeEnabled(false)
    settings.setShortcutsEnabled(false)
    expect(settings.badgeEnabled()).toBe(false)
    expect(settings.shortcutsEnabled()).toBe(false)
  })

  it('keeps only sensible reminder values from storage', () => {
    store.set(
      's2000.app.reminders',
      JSON.stringify({ workout: { enabled: true, time: '25:99', days: [7, 1, 1, 9, 'x'] }, meal: { enabled: true, time: '20:30' } }),
    )
    const read = settings.reminderSettings()
    expect(read.workout).toEqual({ enabled: true, time: '18:00', days: [1, 7] })
    expect(read.meal).toEqual({ enabled: true, time: '20:30' })
    expect(read.water).toEqual(settings.DEFAULT_REMINDERS.water)
  })

  it('falls back to the defaults on broken storage', () => {
    store.set('s2000.app.reminders', '{not json')
    store.set('s2000.app.steps', '[')
    expect(settings.reminderSettings()).toEqual(settings.DEFAULT_REMINDERS)
    expect(settings.stepsSetting().enabled).toBe(false)
  })

  it('forgets the member’s own choices on sign-out but keeps the phone’s', () => {
    settings.setStepsSetting({ enabled: true, lastSyncAt: 1 })
    settings.setBadgeEnabled(false)
    settings.forgetDeviceSettings()
    expect(settings.stepsSetting().enabled).toBe(false)
    expect(settings.badgeEnabled()).toBe(false)
  })
})

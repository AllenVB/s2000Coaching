import { readStoredValue, removeStoredValue, writeStoredValue } from '@/lib/storage'

/**
 * Choices that belong to this phone, not to the account: whether the icon shows a number, which shortcuts it offers,
 * the reminder times, whether steps come from the health app. They live on the phone (a second phone has its own), and
 * every read survives storage being unavailable by falling back to the default.
 */
const BADGE_KEY = 's2000.app.badge'
const SHORTCUTS_KEY = 's2000.app.shortcuts'
const STEPS_KEY = 's2000.app.steps'
const REMINDERS_KEY = 's2000.app.reminders'

function readFlag(key: string, fallback: boolean): boolean {
  const value = readStoredValue(localStorage, key)
  return value === null ? fallback : value === '1'
}

function writeFlag(key: string, value: boolean) {
  writeStoredValue(localStorage, key, value ? '1' : '0')
}

/** The unread count on the app icon: on unless turned off. */
export const badgeEnabled = () => readFlag(BADGE_KEY, true)
export const setBadgeEnabled = (value: boolean) => writeFlag(BADGE_KEY, value)

/** The quick actions on a long press of the icon: on unless turned off. */
export const shortcutsEnabled = () => readFlag(SHORTCUTS_KEY, true)
export const setShortcutsEnabled = (value: boolean) => writeFlag(SHORTCUTS_KEY, value)

/** Steps from Apple Health / Health Connect: off until the member turns it on (it asks the phone for access). */
export interface StepsSetting {
  enabled: boolean
  /** When the last import went through (ms), so opening the app ten times an hour does not send ten. */
  lastSyncAt: number | null
}

export function stepsSetting(): StepsSetting {
  try {
    const parsed = JSON.parse(readStoredValue(localStorage, STEPS_KEY) ?? 'null') as Partial<StepsSetting> | null
    return { enabled: parsed?.enabled === true, lastSyncAt: typeof parsed?.lastSyncAt === 'number' ? parsed.lastSyncAt : null }
  } catch {
    return { enabled: false, lastSyncAt: null }
  }
}

export function setStepsSetting(value: StepsSetting) {
  writeStoredValue(localStorage, STEPS_KEY, JSON.stringify(value))
}

/** One reminder the phone itself gives: a time, and for training the days of the week. */
export interface ReminderSetting {
  enabled: boolean
  /** `HH:MM`, local time. */
  time: string
}

export interface ReminderSettings {
  /** Training days: 1 = Monday … 7 = Sunday. */
  workout: ReminderSetting & { days: number[] }
  meal: ReminderSetting
  water: ReminderSetting
}

export const DEFAULT_REMINDERS: ReminderSettings = {
  workout: { enabled: false, time: '18:00', days: [1, 3, 5] },
  meal: { enabled: false, time: '21:00' },
  water: { enabled: false, time: '14:00' },
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

function reminder<T extends ReminderSetting>(value: unknown, fallback: T): T {
  if (!value || typeof value !== 'object') return fallback
  const raw = value as Partial<T>
  return {
    ...fallback,
    enabled: raw.enabled === true,
    time: typeof raw.time === 'string' && TIME.test(raw.time) ? raw.time : fallback.time,
  }
}

export function reminderSettings(): ReminderSettings {
  try {
    const parsed = JSON.parse(readStoredValue(localStorage, REMINDERS_KEY) ?? 'null') as Partial<ReminderSettings> | null
    const workout = reminder(parsed?.workout, DEFAULT_REMINDERS.workout)
    const days = Array.isArray(parsed?.workout?.days)
      ? [...new Set(parsed.workout.days.filter((day): day is number => Number.isInteger(day) && day >= 1 && day <= 7))].sort()
      : DEFAULT_REMINDERS.workout.days
    return {
      workout: { ...workout, days },
      meal: reminder(parsed?.meal, DEFAULT_REMINDERS.meal),
      water: reminder(parsed?.water, DEFAULT_REMINDERS.water),
    }
  } catch {
    return DEFAULT_REMINDERS
  }
}

export function setReminderSettings(value: ReminderSettings) {
  writeStoredValue(localStorage, REMINDERS_KEY, JSON.stringify(value))
}

/** Signing out of the phone: the next person starts with the defaults, not with this member's times. */
export function forgetDeviceSettings() {
  for (const key of [STEPS_KEY, REMINDERS_KEY]) removeStoredValue(localStorage, key)
}

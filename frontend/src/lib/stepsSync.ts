import { apiFetch } from '@/lib/api'
import { isoDateIn, APP_TIME_ZONE } from '@/lib/date'
import { setStepsSetting, stepsSetting } from '@/lib/deviceSettings'
import { memberHeaders } from '@/lib/memberSession'
import { isNativeApp } from '@/lib/native'

/**
 * Steps from the phone's own health app (Apple Health on iPhone, Health Connect on Android), for members who turned
 * it on. Only the daily step total is read — nothing else in the health app — and it is sent to the member's
 * "Kardiyo & Adım" log, where typed cardio minutes stay untouched.
 */
const DAYS = 7
/** Opening the app again within this long does not read and send again. */
const MIN_INTERVAL_MS = 30 * 60 * 1000

const plugin = () => import('@capgo/capacitor-health')

export class StepsUnavailable extends Error {}

/** Whether this phone has a health app to read from (Health Connect may need installing on older Androids). */
export async function stepsAvailable(): Promise<{ available: boolean; reason?: string }> {
  if (!isNativeApp()) return { available: false }
  try {
    const { Health } = await plugin()
    const result = await Health.isAvailable()
    return { available: result.available, reason: result.reason }
  } catch {
    return { available: false }
  }
}

/** Asks the phone for read access to steps only. Resolves true when it was given. */
export async function requestStepsAccess(): Promise<boolean> {
  const { Health } = await plugin()
  const status = await Health.requestAuthorization({ read: ['steps'], write: [] })
  // iOS never says whether reading was allowed (Apple keeps that private); an empty read then is the only sign.
  return status.readAuthorized.includes('steps') || (status.readDenied.length === 0 && status.writeDenied.length === 0)
}

/** The last week's daily totals, keyed by the Istanbul date the day belongs to. */
export async function readDailySteps(now = new Date()): Promise<{ date: string; steps: number }[]> {
  const { Health } = await plugin()
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (DAYS - 1))
  const { samples } = await Health.queryAggregated({
    dataType: 'steps',
    startDate: start.toISOString(),
    endDate: now.toISOString(),
    bucket: 'day',
    aggregation: 'sum',
  })
  return dailyTotals(samples)
}

/** Buckets as days: the date a bucket starts on (in the coach's time zone), its total rounded, same day summed. */
export function dailyTotals(samples: readonly { startDate: string; value: number }[]): { date: string; steps: number }[] {
  const days = new Map<string, number>()
  for (const sample of samples) {
    if (!Number.isFinite(sample.value) || sample.value <= 0) continue
    // Noon of the bucket's start: a midnight bucket in the phone's zone never lands on the day before in Istanbul.
    const start = new Date(sample.startDate)
    const date = isoDateIn(APP_TIME_ZONE, new Date(start.getTime() + 12 * 60 * 60 * 1000))
    days.set(date, (days.get(date) ?? 0) + Math.round(sample.value))
  }
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, steps]) => ({ date, steps: Math.min(steps, 200_000) }))
}

/**
 * Reads the week and sends it, when the member turned it on and it was not done a moment ago (`force` skips that
 * wait). Quiet on failure: the next opening tries again.
 *
 * @return how many days changed on the server, or null when nothing was sent
 */
export async function syncSteps(sessionToken: string, force = false): Promise<number | null> {
  const setting = stepsSetting()
  if (!isNativeApp() || !setting.enabled) return null
  if (!force && setting.lastSyncAt && Date.now() - setting.lastSyncAt < MIN_INTERVAL_MS) return null
  const days = await readDailySteps()
  const result = await apiFetch<{ changed: number }>('/api/member/activity/steps', {
    method: 'POST',
    headers: memberHeaders(sessionToken),
    body: JSON.stringify({ days }),
  })
  setStepsSetting({ enabled: true, lastSyncAt: Date.now() })
  return result.changed
}

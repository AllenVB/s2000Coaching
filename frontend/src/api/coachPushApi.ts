import { useMutation, useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'

import { keyToBytes, webSupported } from '@/api/pushApi'
import { useAdminAuth } from '@/context/AdminAuthContext'
import { adminHeaders } from '@/lib/adminSession'
import { apiFetch } from '@/lib/api'

export type CoachPushState = 'unsupported' | 'off-on-server' | 'denied' | 'enabled' | 'disabled'

/** This browser's push subscription, registering the site's service worker first if needed. */
async function browserSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

/**
 * The coach's notifications in this browser: a student wrote, booked a call, sent a form video or a weekly check-in.
 * Turned on only by pressing the button. A browser that is also a student's keeps one subscription; the server just
 * lists it for both.
 */
export function useCoachPush() {
  const { token } = useAdminAuth()
  const supported = typeof window !== 'undefined' && webSupported()
  const config = useQuery({
    queryKey: ['admin-push-config'],
    queryFn: () => apiFetch<{ publicKey: string }>('/api/admin/push/config', { headers: adminHeaders(token!) }),
    enabled: Boolean(token) && supported,
    staleTime: 10 * 60 * 1000,
  })
  const [subscribed, setSubscribed] = useState<boolean | null>(supported ? null : false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!supported) return
    void browserSubscription().then((subscription) => setSubscribed(Boolean(subscription) && localStorageFlag()))
  }, [supported])

  const enable = useCallback(async () => {
    setError(null)
    setBusy(true)
    try {
      const key = config.data?.publicKey
      if (!key) throw new Error('Bildirimler sunucuda kapalı.')
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') throw new Error('Tarayıcı bildirim iznini vermedi.')
      const registration = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register('/sw.js'))
      await navigator.serviceWorker.ready
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(key) }))
      const json = subscription.toJSON()
      await apiFetch<void>('/api/admin/push/subscription', {
        method: 'POST',
        headers: adminHeaders(token!),
        body: JSON.stringify({ endpoint: json.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth }),
      })
      setLocalStorageFlag(true)
      setSubscribed(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Bildirimler açılamadı.')
    } finally {
      setBusy(false)
    }
  }, [config.data, token])

  const disable = useCallback(async () => {
    setError(null)
    setBusy(true)
    try {
      await forgetCoachPush(token!)
      setSubscribed(false)
    } finally {
      setBusy(false)
    }
  }, [token])

  let state: CoachPushState = 'disabled'
  if (!supported) state = 'unsupported'
  else if (config.data && config.data.publicKey === '') state = 'off-on-server'
  else if (typeof Notification !== 'undefined' && Notification.permission === 'denied') state = 'denied'
  else if (subscribed) state = 'enabled'

  return { state, loading: config.isLoading || subscribed === null, enable, disable, busy, error }
}

export function useSendTestPush() {
  const { token } = useAdminAuth()
  return useMutation({
    mutationFn: () => apiFetch<{ sent: number }>('/api/admin/push/test', { method: 'POST', headers: adminHeaders(token!) }),
  })
}

/**
 * This browser stops getting the coach's notifications: on turning them off and on signing out. The browser's own
 * subscription is kept, since a student signed in here may use it too. Best effort.
 */
export async function forgetCoachPush(sessionToken: string) {
  setLocalStorageFlag(false)
  if (!webSupported()) return
  const subscription = await browserSubscription().catch(() => null)
  if (!subscription) return
  await apiFetch<void>('/api/admin/push/subscription', {
    method: 'DELETE',
    headers: adminHeaders(sessionToken),
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  }).catch(() => undefined)
}

// The browser subscription alone does not say whether it was turned on for the coach (a student's could exist), so
// this browser remembers that it did.
const FLAG = 's2000.coachPush'

function localStorageFlag(): boolean {
  try {
    return localStorage.getItem(FLAG) === '1'
  } catch {
    return false
  }
}

function setLocalStorageFlag(on: boolean) {
  try {
    if (on) localStorage.setItem(FLAG, '1')
    else localStorage.removeItem(FLAG)
  } catch {
    // Private mode: the switch just shows "off" next time.
  }
}

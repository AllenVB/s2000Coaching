import { Capacitor } from '@capacitor/core'
import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'

import { useMemberAuth } from '@/context/MemberAuthContext'
import { apiFetch } from '@/lib/api'
import { memberHeaders } from '@/lib/memberSession'
import { isNativeApp } from '@/lib/native'
import {
  PermissionDeniedError,
  nativePermissionDenied,
  nativePlatform,
  registerNativePush,
  storeNativeToken,
  storedNativeToken,
} from '@/lib/nativePush'

/** The server's VAPID public key as the bytes `pushManager.subscribe` wants; empty means notifications are off. */
export function keyToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4)
  const raw = atob((base64Url + padding).replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))
  for (let index = 0; index < raw.length; index += 1) {
    bytes[index] = raw.charCodeAt(index)
  }
  return bytes
}

export const webSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export type PushState = 'unsupported' | 'off-on-server' | 'denied' | 'enabled' | 'disabled'

interface PushConfig {
  publicKey: string
  /** iOS: the server can send through Apple. */
  nativeEnabled?: boolean
  /** Android: the server can send through Firebase. Absent from servers that cannot. */
  androidEnabled?: boolean
}

/**
 * Whether this app can be sent notifications. On Android it must not even try otherwise: registering without Firebase
 * set up in the app closes the app, so the server's word is what decides.
 */
function appPushEnabled(config: PushConfig | undefined): boolean {
  if (!config) return false
  return Capacitor.getPlatform() === 'android' ? config.androidEnabled === true : config.nativeEnabled === true
}

/**
 * Phone notifications for this device: whether they can be turned on, whether they are on, and the switch.
 * A device is only subscribed after the member presses the button, never on page load. In the iOS app this goes
 * through Apple (the device token is registered with the server); in a browser, through Web Push.
 */
export function usePushNotifications() {
  const { session } = useMemberAuth()
  const native = isNativeApp()
  const supported = native || webSupported()
  const config = useQuery({
    queryKey: ['push-config'],
    queryFn: () => apiFetch<PushConfig>('/api/member/push/config', { headers: memberHeaders(session!.token) }),
    enabled: Boolean(session) && supported,
    staleTime: 10 * 60 * 1000,
  })
  const [subscribed, setSubscribed] = useState<boolean | null>(() => (native ? Boolean(storedNativeToken()) : null))
  const [denied, setDenied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (native) {
      void nativePermissionDenied().then(setDenied).catch(() => undefined)
      return
    }
    if (!webSupported()) return
    navigator.serviceWorker.getRegistration().then(async (registration) => {
      setSubscribed(Boolean(registration && (await registration.pushManager.getSubscription())))
    })
  }, [native])

  const enable = useCallback(async () => {
    setError(null)
    setBusy(true)
    try {
      if (native) {
        if (!appPushEnabled(config.data)) throw new Error('Bildirimler şu an kapalı.')
        const token = await registerNativePush()
        await apiFetch<void>('/api/member/push/devices', {
          method: 'POST',
          headers: memberHeaders(session!.token),
          body: JSON.stringify({ token, platform: nativePlatform() }),
        })
        storeNativeToken(token)
        setSubscribed(true)
        return
      }
      const key = config.data?.publicKey
      if (!key) throw new Error('Bildirimler şu an kapalı.')
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') throw new Error('Tarayıcı bildirim iznini vermedi.')
      const registration = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register('/sw.js'))
      await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(key) })
      const json = subscription.toJSON()
      await apiFetch<void>('/api/member/push/subscription', {
        method: 'POST',
        headers: memberHeaders(session!.token),
        body: JSON.stringify({ endpoint: json.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth }),
      })
      setSubscribed(true)
    } catch (cause) {
      if (cause instanceof PermissionDeniedError) setDenied(true)
      setError(cause instanceof Error ? cause.message : 'Bildirimler açılamadı.')
    } finally {
      setBusy(false)
    }
  }, [config.data, native, session])

  const disable = useCallback(async () => {
    setError(null)
    setBusy(true)
    try {
      if (native) {
        await forgetNativePushDevice(session!.token)
        setSubscribed(false)
        return
      }
      const registration = await navigator.serviceWorker.getRegistration()
      const subscription = await registration?.pushManager.getSubscription()
      if (subscription) {
        await apiFetch<void>('/api/member/push/subscription', {
          method: 'DELETE',
          headers: memberHeaders(session!.token),
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        })
        await subscription.unsubscribe()
      }
      setSubscribed(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Bildirimler kapatılamadı.')
    } finally {
      setBusy(false)
    }
  }, [native, session])

  let state: PushState = 'disabled'
  if (!supported) state = 'unsupported'
  else if (config.data && (native ? !appPushEnabled(config.data) : config.data.publicKey === '')) state = 'off-on-server'
  else if (native ? denied : typeof Notification !== 'undefined' && Notification.permission === 'denied') state = 'denied'
  else if (subscribed) state = 'enabled'

  return { state, loading: config.isLoading || subscribed === null, enable, disable, busy, error }
}

/**
 * The app's phone stops receiving this member's notifications: on turning them off, and on signing out (the next
 * person to sign in on the phone registers it again for themselves). Best effort; a failure leaves the token, and the
 * server moves it to whoever registers the phone next.
 */
export async function forgetNativePushDevice(sessionToken: string) {
  const token = storedNativeToken()
  if (!token) return
  storeNativeToken(null)
  await apiFetch<void>('/api/member/push/devices', {
    method: 'DELETE',
    headers: memberHeaders(sessionToken),
    body: JSON.stringify({ token }),
  }).catch(() => undefined)
}

/** Chrome/Edge offer an install prompt through an event; it is kept until the member presses the button. */
interface InstallEvent extends Event {
  prompt: () => Promise<void>
}

export function useInstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null)
  const standalone = typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches
  const ios = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent)

  useEffect(() => {
    const capture = (raw: Event) => {
      raw.preventDefault()
      setEvent(raw as InstallEvent)
    }
    window.addEventListener('beforeinstallprompt', capture)
    return () => window.removeEventListener('beforeinstallprompt', capture)
  }, [])

  // The app is already installed, by definition: nothing to offer there.
  const native = isNativeApp()
  return {
    installed: standalone || native,
    canPrompt: event !== null && !native,
    showIosHint: ios && !standalone && !native,
    install: async () => {
      await event?.prompt()
      setEvent(null)
    },
  }
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Platform } from 'react-native'

import { useApi, useAuth } from '@/lib/auth'
import { api } from '@/lib/client'
import {
  devicesPath,
  forgetPushDevice,
  loadNotifications,
  pushAvailable,
  pushPlatform,
  storedPushToken,
  storePushToken,
} from '@/lib/pushDevice'
import type { Session } from '@/lib/session'

/**
 * Phone notifications through the server's own APNs (iOS) and Firebase (Android) senders, as the previous app did:
 * the phone's native token is registered at /api/{member|admin}/push/devices (see pushDevice.ts).
 *
 * Nothing is asked for on start: the person turns notifications on in Profil, which is when the system asks.
 */
interface PushConfig {
  nativeEnabled: boolean
  androidEnabled: boolean
}

/** The phone's current native token, after the system's permission (asked here if it has not been yet). */
async function nativeToken(ask: boolean): Promise<string> {
  const Notifications = await loadNotifications()
  if (Platform.OS === 'android') {
    // Android 13+ only shows the permission question once the app has a channel.
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Bildirimler',
      importance: Notifications.AndroidImportance.HIGH,
    })
  }
  let permission = await Notifications.getPermissionsAsync()
  if (!permission.granted && ask && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync()
  if (!permission.granted) throw new PushDeniedError()
  const token = await Notifications.getDevicePushTokenAsync()
  if (typeof token.data !== 'string' || !token.data) throw new Error('Bu telefon bildirim adresi vermedi.')
  return token.data
}

export class PushDeniedError extends Error {
  constructor() {
    super('Bildirim izni verilmedi. Telefonun Ayarlar → S2000 Fitness Coaching → Bildirimler bölümünden açabilirsin.')
  }
}

/**
 * After an app update or a restore the system may hand out a new token: sent again on start, quietly, for a phone that
 * has notifications on.
 */
export async function refreshPushToken(role: Session['role'], sessionToken: string) {
  const stored = await storedPushToken()
  if (!stored) return
  const current = await nativeToken(false)
  if (current === stored) return
  await api(devicesPath(role), { method: 'POST', token: sessionToken, body: { token: current, platform: pushPlatform } })
  await storePushToken(current)
}

export type PushState = 'unavailable' | 'off-on-server' | 'enabled' | 'disabled'

/** The switch in Profil: whether notifications can be on here, whether they are, and turning them on or off. */
export function usePushNotifications() {
  const { session } = useAuth()
  const request = useApi()
  const queryClient = useQueryClient()
  const role = session?.role ?? 'member'
  const config = useQuery({
    queryKey: ['push-config', role],
    queryFn: () => request<PushConfig>(devicesPath(role).replace(/\/devices$/, '/config')),
    enabled: pushAvailable && Boolean(session),
    staleTime: 10 * 60 * 1000,
  })
  const stored = useQuery({ queryKey: ['push-token'], queryFn: storedPushToken, enabled: pushAvailable, staleTime: Infinity })
  const onServer = config.data ? (pushPlatform === 'ANDROID' ? config.data.androidEnabled : config.data.nativeEnabled) : true

  const enable = useMutation({
    mutationFn: async () => {
      if (!onServer) throw new Error('Bildirimler şu an kapalı.')
      const token = await nativeToken(true)
      await request<void>(devicesPath(role), { method: 'POST', body: { token, platform: pushPlatform } })
      await storePushToken(token)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['push-token'] }),
  })
  const disable = useMutation({
    mutationFn: async () => {
      if (session) await forgetPushDevice(session.role, session.token)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['push-token'] }),
  })

  let state: PushState = 'disabled'
  if (!pushAvailable) state = 'unavailable'
  else if (!onServer) state = 'off-on-server'
  else if (stored.data) state = 'enabled'

  return { state, loading: config.isLoading || stored.isLoading, enable, disable }
}

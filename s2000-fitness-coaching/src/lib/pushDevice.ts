import { isRunningInExpoGo } from 'expo'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

import { api } from '@/lib/client'
import type { Session } from '@/lib/session'

/**
 * This phone's registration for notifications: the native token the server sends to (APNs on iOS, Firebase on
 * Android), kept in the keychain. Only an installed build of this app has one: Expo Go's token would be Expo Go's
 * (and Android dropped push there), and the web preview has none.
 */
const TOKEN_KEY = 's2000.pushToken'

export type PushPlatform = 'IOS' | 'ANDROID'

export const pushPlatform: PushPlatform | null = Platform.OS === 'ios' ? 'IOS' : Platform.OS === 'android' ? 'ANDROID' : null

/** An installed build: not Expo Go, not the web preview. */
export const pushAvailable = pushPlatform !== null && !isRunningInExpoGo()

/** Loaded only where it can work, so Expo Go shows no warnings about it. */
export const loadNotifications = () => import('expo-notifications')

export function devicesPath(role: Session['role']) {
  return role === 'member' ? '/api/member/push/devices' : '/api/admin/push/devices'
}

export async function storedPushToken(): Promise<string | null> {
  if (!pushAvailable) return null
  return SecureStore.getItemAsync(TOKEN_KEY)
}

export async function storePushToken(token: string | null) {
  if (token) await SecureStore.setItemAsync(TOKEN_KEY, token)
  else await SecureStore.deleteItemAsync(TOKEN_KEY)
}

/**
 * The phone stops receiving this person's notifications: on turning them off and on signing out (whoever signs in next
 * registers it again). Best effort: if it fails, the server moves the token to whoever registers this phone next.
 */
export async function forgetPushDevice(role: Session['role'], sessionToken: string) {
  const token = await storedPushToken().catch(() => null)
  if (!token) return
  await storePushToken(null).catch(() => undefined)
  await api(devicesPath(role), { method: 'DELETE', token: sessionToken, body: { token } }).catch(() => undefined)
}

import { isNativeApp } from '@/lib/native'
import { readStoredValue, removeStoredValue, writeStoredValue } from '@/lib/storage'

/**
 * Signing in with Face ID / Touch ID / a fingerprint, in the app only. The e-mail and password are kept in the phone's
 * Keychain (iOS) or Keystore (Android) behind the phone's own biometric lock, so reading them back needs the member's
 * face or finger every time; the app then signs in with them exactly as if they had been typed, so the server checks
 * the password as always. Nothing about it is stored anywhere else.
 */
const SERVER = 's2000coaching.me'

export interface BiometricInfo {
  available: boolean
  /** "Face ID", "Touch ID", "parmak izi", ... for the buttons. */
  label: string
}

/** Codes the plugin uses when the member simply cancelled: no message needed. */
const CANCELLED = new Set([11, 15, 16, 17])
/** The saved login is gone or was invalidated (a new face or finger was enrolled). */
const NO_SAVED_LOGIN = 21

export class BiometricCancelled extends Error {}
export class BiometricLoginGone extends Error {}

const plugin = () => import('@capgo/capacitor-native-biometric')

function codeOf(error: unknown): number | null {
  const code = (error as { code?: unknown } | null)?.code
  const parsed = typeof code === 'number' ? code : typeof code === 'string' ? Number.parseInt(code, 10) : Number.NaN
  return Number.isNaN(parsed) ? null : parsed
}

export async function biometricInfo(): Promise<BiometricInfo> {
  if (!isNativeApp()) return { available: false, label: '' }
  try {
    const { NativeBiometric, BiometryType } = await plugin()
    const result = await NativeBiometric.isAvailable()
    const labels: Partial<Record<number, string>> = {
      [BiometryType.FACE_ID]: 'Face ID',
      [BiometryType.TOUCH_ID]: 'Touch ID',
      [BiometryType.FINGERPRINT]: 'parmak izi',
      [BiometryType.FACE_AUTHENTICATION]: 'yüz tanıma',
      [BiometryType.IRIS_AUTHENTICATION]: 'iris',
      [BiometryType.MULTIPLE]: 'parmak izi / yüz',
    }
    return { available: result.isAvailable, label: labels[result.biometryType] ?? 'biyometrik giriş' }
  } catch {
    return { available: false, label: '' }
  }
}

export async function hasSavedLogin(): Promise<boolean> {
  if (!isNativeApp()) return false
  try {
    const { NativeBiometric } = await plugin()
    return (await NativeBiometric.isCredentialsSaved({ server: SERVER })).isSaved
  } catch {
    return false
  }
}

/** Keeps the login behind the phone's biometric lock (Android asks for the finger or face right away). */
export async function saveLogin(email: string, password: string): Promise<void> {
  const { NativeBiometric, AccessControl } = await plugin()
  try {
    await NativeBiometric.setCredentials({
      server: SERVER,
      username: email,
      password,
      accessControl: AccessControl.BIOMETRY_CURRENT_SET,
    })
  } catch (error) {
    if (CANCELLED.has(codeOf(error) ?? -1)) throw new BiometricCancelled()
    throw new Error('Bu telefonda biyometrik giriş açılamadı.')
  }
}

/** Asks for the face or finger, then hands back the saved login. */
export async function readLogin(label: string): Promise<{ email: string; password: string }> {
  const { NativeBiometric } = await plugin()
  try {
    const saved = await NativeBiometric.getSecureCredentials({
      server: SERVER,
      reason: 'Hesabına giriş yap',
      title: `${label} ile giriş`,
      negativeButtonText: 'Şifreyle gir',
    })
    return { email: saved.username, password: saved.password }
  } catch (error) {
    const code = codeOf(error)
    if (code !== null && CANCELLED.has(code)) throw new BiometricCancelled()
    if (code === NO_SAVED_LOGIN) {
      await forgetLogin()
      throw new BiometricLoginGone('Kayıtlı girişin artık geçerli değil; şifrenle gir, sonra yeniden açabilirsin.')
    }
    throw new Error(`${label} ile giriş yapılamadı; şifrenle gir.`)
  }
}

export async function forgetLogin(): Promise<void> {
  if (!isNativeApp()) return
  try {
    const { NativeBiometric } = await plugin()
    await NativeBiometric.deleteCredentials({ server: SERVER })
  } catch {
    // Nothing was saved.
  }
}

const DECLINED_KEY = 's2000.biometric.declined'
const SIGNED_OUT_KEY = 's2000.signedOutByHand'

/** "Şimdi değil" after a password sign-in: not asked again on this phone (Profil can still turn it on). */
export const biometricDeclined = () => readStoredValue(localStorage, DECLINED_KEY) === '1'
export const rememberBiometricDeclined = () => writeStoredValue(localStorage, DECLINED_KEY, '1')
export const clearBiometricDeclined = () => removeStoredValue(localStorage, DECLINED_KEY)

/** Set by "Çıkış Yap", so the sign-in screen that follows does not ask for the face or finger by itself. */
export const markSignedOutByHand = () => writeStoredValue(sessionStorage, SIGNED_OUT_KEY, '1')
export const signedOutByHand = () => readStoredValue(sessionStorage, SIGNED_OUT_KEY) === '1'
export const clearSignedOutByHand = () => removeStoredValue(sessionStorage, SIGNED_OUT_KEY)

import { isNativeApp } from '@/lib/native'

/**
 * Soft touches: a short, light tick under the finger when something is tapped, a distinct pattern when a save worked
 * or failed. In the iOS and Android apps this is the system's own haptic engine (the Taptic Engine on an iPhone); in
 * a browser it is the vibration motor where the browser allows it (Chrome on Android). Safari on the iPhone has no
 * vibration for web pages, so there it is simply silent; nothing else changes.
 *
 * The member can turn it off (Profil); the choice stays on that phone. Nothing here ever throws: a phone without a
 * motor, an old app build without the plugin, or a browser that refuses is just a phone that does not buzz.
 */
export type HapticKind = 'tap' | 'select' | 'success' | 'warning' | 'error'

const STORAGE_KEY = 's2000.haptics'

/** Vibration patterns for the browser, in milliseconds: kept short, so they read as a touch rather than a buzz. */
export const WEB_PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 8,
  select: 6,
  success: [10, 60, 18],
  warning: [18, 80, 18],
  error: [28, 70, 28, 70, 28],
}

export function hapticsEnabled(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

export function setHapticsEnabled(enabled: boolean): void {
  try {
    if (enabled) window.localStorage.removeItem(STORAGE_KEY)
    else window.localStorage.setItem(STORAGE_KEY, 'off')
  } catch {
    // Private mode or blocked storage: the setting just does not stick.
  }
}

/** Whether this device can give any feedback at all, so the setting is only offered where it does something. */
export function hapticsSupported(): boolean {
  return isNativeApp() || (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function')
}

type HapticsPlugin = typeof import('@capacitor/haptics')
let plugin: Promise<HapticsPlugin | null> | null = null

function nativePlugin(): Promise<HapticsPlugin | null> {
  // Loaded on first use, and only in the app: the web pages never carry it.
  plugin ??= import('@capacitor/haptics').catch(() => null)
  return plugin
}

export function haptic(kind: HapticKind = 'tap'): void {
  if (!hapticsEnabled()) {
    return
  }
  if (isNativeApp()) {
    void nativePlugin()
      .then(async (module) => {
        if (!module) return
        const { Haptics, ImpactStyle, NotificationType } = module
        if (kind === 'tap') await Haptics.impact({ style: ImpactStyle.Light })
        else if (kind === 'select') await Haptics.selectionChanged()
        else
          await Haptics.notification({
            type:
              kind === 'success' ? NotificationType.Success : kind === 'warning' ? NotificationType.Warning : NotificationType.Error,
          })
      })
      .catch(() => undefined)
    return
  }
  try {
    navigator.vibrate?.(WEB_PATTERNS[kind])
  } catch {
    // Some browsers throw when vibration is not allowed yet (no user gesture); that is fine.
  }
}

/** The things a tap lands on that should answer with a tick. Text fields do not: the keyboard has its own. */
const TAPPABLE =
  'button, a[href], [role="tab"], [role="button"], summary, label, input[type="checkbox"], input[type="radio"], select'

/**
 * One listener for the whole app: every real tap on something tappable gives a light tick, so every button, tab and
 * link answers the finger without each one having to ask. Only touch counts (a mouse click on a computer stays
 * silent), a disabled control stays silent, and `data-haptic="off"` on an element or a parent turns it off there.
 * Returns the function that removes it.
 */
let lastTouchAt = 0

/**
 * Whether a finger touched the screen within the last `ms` milliseconds. A save answers with a buzz only then, so
 * the saves the pages make on their own (marking messages read, a queued workout going out) stay silent.
 */
export function touchedRecently(ms = 4000, now = Date.now()): boolean {
  return lastTouchAt > 0 && now - lastTouchAt <= ms
}

export function installTapHaptics(root: Document = document): () => void {
  let lastPointer: string | null = null
  const onPointerDown = (event: PointerEvent) => {
    lastPointer = event.pointerType
    if (event.pointerType === 'touch') lastTouchAt = Date.now()
  }
  const onClick = (event: MouseEvent) => {
    if (lastPointer !== 'touch') return
    const target = event.target instanceof Element ? event.target.closest(TAPPABLE) : null
    if (!target || target.closest('[data-haptic="off"]')) return
    if ((target as HTMLButtonElement).disabled || target.getAttribute('aria-disabled') === 'true') return
    haptic(target.getAttribute('role') === 'tab' || target.matches('select') ? 'select' : 'tap')
  }
  root.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true })
  root.addEventListener('click', onClick, { capture: true, passive: true })
  return () => {
    root.removeEventListener('pointerdown', onPointerDown, { capture: true })
    root.removeEventListener('click', onClick, { capture: true })
  }
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { haptic, hapticsEnabled, installTapHaptics, setHapticsEnabled, WEB_PATTERNS } from '@/lib/haptics'

vi.mock('@/lib/native', () => ({ isNativeApp: () => false }))

/** Just enough of an element for the tap listener: what it is, whether it is disabled, and what is around it. */
function element(options: { tappable?: boolean; role?: string; disabled?: boolean; quiet?: boolean; select?: boolean } = {}) {
  const self = {
    disabled: options.disabled ?? false,
    getAttribute: (name: string) => (name === 'role' ? (options.role ?? null) : null),
    matches: (selector: string) => selector === 'select' && Boolean(options.select),
    closest: (selector: string) => {
      if (selector === '[data-haptic="off"]') return options.quiet ? self : null
      return options.tappable === false ? null : self
    },
  }
  return self
}

describe('haptics in the browser', () => {
  const vibrate = vi.fn()
  const store = new Map<string, string>()
  const root = new EventTarget()
  let remove: () => void = () => undefined

  beforeEach(() => {
    vibrate.mockReset()
    store.clear()
    vi.stubGlobal('Element', Object)
    vi.stubGlobal('navigator', { vibrate })
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
        removeItem: (key: string) => void store.delete(key),
      },
    })
    remove = installTapHaptics(root as unknown as Document)
  })

  afterEach(() => {
    remove()
    vi.unstubAllGlobals()
  })

  // dispatchEvent sets `target` itself; the fake element goes in through a getter instead.
  const tapOn = (target: ReturnType<typeof element>, pointerType = 'touch') => {
    root.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType }))
    const click = new Event('click')
    Object.defineProperty(click, 'target', { get: () => target })
    root.dispatchEvent(click)
  }

  it('ticks lightly when a button is tapped, and as a selection for a tab', () => {
    tapOn(element())
    expect(vibrate).toHaveBeenLastCalledWith(WEB_PATTERNS.tap)
    tapOn(element({ role: 'tab' }))
    expect(vibrate).toHaveBeenLastCalledWith(WEB_PATTERNS.select)
  })

  it('stays silent for a mouse, a disabled button, a quiet area and plain text', () => {
    tapOn(element(), 'mouse')
    tapOn(element({ disabled: true }))
    tapOn(element({ quiet: true }))
    tapOn(element({ tappable: false }))
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('can be turned off, and remembers it', () => {
    setHapticsEnabled(false)
    expect(hapticsEnabled()).toBe(false)
    tapOn(element())
    haptic('success')
    expect(vibrate).not.toHaveBeenCalled()
    setHapticsEnabled(true)
    haptic('error')
    expect(vibrate).toHaveBeenLastCalledWith(WEB_PATTERNS.error)
  })
})

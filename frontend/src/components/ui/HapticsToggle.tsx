import { useState } from 'react'

import { haptic, hapticsEnabled, hapticsSupported, setHapticsEnabled } from '@/lib/haptics'

/**
 * The switch for the soft touches (a light tick under the finger, a buzz when a save works or fails). Shown only on a
 * device that can do it — the iOS and Android apps, and browsers with vibration such as Chrome on Android; Safari on
 * the iPhone cannot, so there it would be a switch that does nothing. The choice is kept on this device.
 */
export function HapticsToggle() {
  const [enabled, setEnabled] = useState(hapticsEnabled)
  if (!hapticsSupported()) {
    return null
  }

  const toggle = () => {
    const next = !enabled
    setHapticsEnabled(next)
    setEnabled(next)
    // Turning it on answers at once, so the member feels what they chose.
    if (next) haptic('success')
  }

  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-semibold text-text-primary">Dokunuşta titreşim</p>
        <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
          Düğmelere dokununca hafif bir tık, kaydedince kısa bir onay titreşimi.
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label="Dokunuşta titreşim"
        onClick={toggle}
        data-haptic="off"
        className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors duration-300 ${
          enabled ? 'border-primary bg-primary' : 'border-border-strong bg-surface-elevated'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute left-1 h-6 w-6 rounded-full bg-text-primary shadow transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
            enabled ? 'translate-x-6' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  )
}

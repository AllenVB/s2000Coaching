import { useState } from 'react'

import { SettingSwitch } from '@/components/ui/SettingSwitch'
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
    <SettingSwitch
      label="Dokunuşta titreşim"
      description="Düğmelere dokununca hafif bir tık, kaydedince kısa bir onay titreşimi."
      checked={enabled}
      onChange={toggle}
    />
  )
}

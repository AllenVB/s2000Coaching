import type { ReactNode } from 'react'

/** An on/off row of the app's settings: what it is, a line about it, and the switch. */
export function SettingSwitch({
  label,
  description,
  checked,
  disabled = false,
  onChange,
  children,
}: {
  label: string
  description?: ReactNode
  checked: boolean
  disabled?: boolean
  onChange: (next: boolean) => void
  /** Shown under the row while the switch is on: the times of a reminder, a status line. */
  children?: ReactNode
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-text-primary">{label}</p>
          {description ? <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">{description}</p> : null}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          disabled={disabled}
          onClick={() => onChange(!checked)}
          data-haptic="off"
          className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors duration-300 disabled:opacity-50 ${
            checked ? 'border-primary bg-primary' : 'border-border-strong bg-surface-elevated'
          }`}
        >
          <span
            aria-hidden="true"
            className={`absolute left-1 h-6 w-6 rounded-full bg-text-primary shadow transition-transform duration-500 ease-spring ${
              checked ? 'translate-x-6' : 'translate-x-0'
            }`}
          />
        </button>
      </div>
      {children}
    </div>
  )
}

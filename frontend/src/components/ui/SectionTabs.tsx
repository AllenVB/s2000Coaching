/**
 * Pill tabs for switching between two or three views of one page (Antrenman / Beslenme …). The orange pill slides
 * to the chosen tab rather than jumping, so the eye follows the change; with reduced motion it simply moves.
 */
export function SectionTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { value: T; label: string }[]
  value: T
  onChange: (next: T) => void
  label: string
}) {
  const index = Math.max(
    0,
    tabs.findIndex((tab) => tab.value === value),
  )

  return (
    <div
      role="tablist"
      aria-label={label}
      className="relative mb-6 grid rounded-full border border-border bg-canvas p-1 text-xs font-semibold uppercase tracking-wide"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 rounded-full bg-primary shadow-[0_4px_14px_-4px_rgba(255,107,44,0.6)] transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none"
        style={{ width: `calc((100% - 0.5rem) / ${tabs.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={value === tab.value}
          onClick={() => onChange(tab.value)}
          className={`relative flex min-h-11 items-center justify-center rounded-full px-3 transition-colors duration-300 ${
            value === tab.value ? 'text-canvas' : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

/** Which tab the address asks for (`?sekme=…`), falling back to the first. */
export function tabFromParam<T extends string>(param: string | null, tabs: { value: T }[]): T {
  return tabs.find((tab) => tab.value === param)?.value ?? tabs[0].value
}

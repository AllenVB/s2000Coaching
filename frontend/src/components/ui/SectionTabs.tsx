/**
 * A segmented control for two or three views of one page (Antrenman / Beslenme …), drawn the way iOS draws one: a
 * frosted track with a lighter bubble of glass under the chosen tab, which springs across rather than jumping. The
 * chosen label is the bright one; the others stay quiet. With reduced motion the bubble simply moves.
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
      className="relative mb-6 grid rounded-full border border-white/5 bg-surface/60 p-1 text-xs font-semibold uppercase tracking-wide backdrop-blur-md"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className="glass-bubble absolute inset-y-1 left-1 rounded-full transition-transform duration-500 ease-spring motion-reduce:transition-none"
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
            value === tab.value ? 'text-text-primary' : 'text-text-muted hover:text-text-secondary'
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

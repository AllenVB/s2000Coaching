import { DAY_TYPES, type NutritionDayType } from '@/types/nutrition'

/** The switch between a plan's training-day half and its rest-day half. */
export function DayTypeTabs({
  value,
  onChange,
  labels = 'long',
}: {
  value: NutritionDayType
  onChange: (next: NutritionDayType) => void
  labels?: 'long' | 'short'
}) {
  const index = Math.max(
    0,
    DAY_TYPES.findIndex((entry) => entry.value === value),
  )
  // The same glass segmented control as the page tabs (SectionTabs), in its compact inline size.
  return (
    <div
      role="tablist"
      aria-label="Gün türü"
      className="relative inline-grid grid-cols-2 rounded-full border border-white/5 bg-surface/60 p-1 text-xs font-semibold uppercase tracking-wide backdrop-blur-md"
    >
      <span
        aria-hidden="true"
        className="glass-bubble absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/2)] rounded-full transition-transform duration-500 ease-spring motion-reduce:transition-none"
        style={{ transform: `translateX(${index * 100}%)` }}
      />
      {DAY_TYPES.map((entry) => (
        <button
          key={entry.value}
          type="button"
          role="tab"
          aria-selected={value === entry.value}
          onClick={() => onChange(entry.value)}
          className={`relative rounded-full px-4 py-2 transition-colors duration-300 ${
            value === entry.value ? 'text-text-primary' : 'text-text-muted hover:text-text-secondary'
          }`}
        >
          {labels === 'long' ? entry.label : entry.short}
        </button>
      ))}
    </div>
  )
}

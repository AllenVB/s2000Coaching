import { useEffect, useRef, type ReactNode } from 'react'

/**
 * Chips on one line that slide sideways when they do not fit, instead of wrapping into rows. The strip bleeds to the
 * edges of its parent (so the chips glide under the page margin) and opens with the chosen chip in view.
 */
export function ChipStrip({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  const strip = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = strip.current
    const chosen = element?.querySelector<HTMLElement>('[aria-pressed="true"], [aria-selected="true"], [aria-current="page"]')
    if (!element || !chosen) return
    // Scroll only the strip itself (scrollIntoView would also move the page).
    element.scrollLeft = Math.max(0, chosen.offsetLeft - (element.clientWidth - chosen.offsetWidth) / 2)
  }, [])

  return (
    <div
      ref={strip}
      role="group"
      aria-label={label}
      className={`-mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden ${className}`}
    >
      {children}
    </div>
  )
}

/** One chip of a {@link ChipStrip}. */
export function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`h-10 shrink-0 whitespace-nowrap rounded-full border px-4 text-xs font-semibold transition-colors ${
        selected
          ? 'border-primary bg-primary/15 text-primary'
          : 'border-border-strong text-text-secondary hover:border-primary/60 hover:text-text-primary'
      }`}
    >
      {children}
    </button>
  )
}

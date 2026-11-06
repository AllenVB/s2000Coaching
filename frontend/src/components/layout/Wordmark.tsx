import { BRAND_INITIALS } from '@/lib/brand'

/** The mark: the coach's initials in a rounded square. */
export function BrandBadge({ className = 'h-9 w-9 text-sm' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-lg border border-border bg-surface font-display font-black tracking-wider text-primary ${className}`}
    >
      {BRAND_INITIALS}
    </span>
  )
}

/**
 * The name beside the mark, on two lines: first names above, surname in the accent colour below. It is one image to
 * a screen reader (the link around it carries the label), and a size down on the narrowest phones so the cart and
 * menu buttons stay beside it.
 */
export function Wordmark() {
  return (
    <span className="flex flex-col leading-none">
      <span className="font-display text-sm font-bold uppercase tracking-wider text-text-primary sm:text-base">
        Süleyman Emre
      </span>
      <span className="mt-0.5 text-xs font-semibold uppercase tracking-[0.22em] text-primary">ARLI</span>
    </span>
  )
}

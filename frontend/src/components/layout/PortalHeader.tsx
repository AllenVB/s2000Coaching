import { Link } from 'react-router-dom'

import { BRAND_INITIALS } from '@/lib/brand'

import type { ReactNode } from 'react'
import { isNativeApp } from '@/lib/native'

/** Minimal header for the member and management pages — no landing-page section nav or cart. */
export function PortalHeader({
  eyebrow,
  title,
  action,
  titleTo,
}: {
  eyebrow: string
  title: string
  action?: ReactNode
  /** Makes the name a link (the member's name opens Profil, which is not on the phone's tab bar). */
  titleTo?: string
}) {
  return (
    // Frosted glass, as iOS bars are: what scrolls under it stays faintly visible instead of being cut off by a slab.
    <header className="safe-top safe-x sticky top-0 z-40 w-full border-b border-white/5 bg-canvas/65 backdrop-blur-xl backdrop-saturate-150 print:hidden">
      <div className="mx-auto flex min-h-[72px] max-w-[1280px] items-center justify-between gap-3 px-4 py-3 sm:gap-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/"
            aria-label="Ana sayfaya dön"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface/70 font-display text-sm font-black tracking-wider text-primary sm:h-9 sm:w-9"
          >
            {BRAND_INITIALS}
          </Link>
          {titleTo ? (
            <Link to={titleTo} aria-label={`${title} · profil`} className="flex min-w-0 flex-col leading-none hover:opacity-85">
              <span className="truncate text-xs font-semibold uppercase tracking-[0.22em] text-primary">{eyebrow}</span>
              <span className="mt-1 truncate font-display text-base font-bold uppercase tracking-wider text-text-primary">{title}</span>
            </Link>
          ) : (
            <div className="flex min-w-0 flex-col leading-none">
              <span className="truncate text-xs font-semibold uppercase tracking-[0.22em] text-primary">{eyebrow}</span>
              <span className="mt-1 truncate font-display text-base font-bold uppercase tracking-wider text-text-primary">
                {title}
              </span>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {/* Not on a phone: the logo beside the name is the same link, and this one is what pushed the controls onto
              a second row. `max-sm:hidden` and not `hidden`, because the link sets its own display. */}
          {/* There is no site to go back to inside the app. */}
          {isNativeApp() ? null : (
            <Link
              to="/"
              className="inline-flex min-h-10 items-center text-xs font-medium max-sm:hidden text-text-secondary transition-colors hover:text-text-primary"
            >
              Siteye dön
            </Link>
          )}
          {action}
        </div>
      </div>
    </header>
  )
}

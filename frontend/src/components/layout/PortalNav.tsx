import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'

import type { ComponentType } from 'react'

export interface PortalNavItem {
  to: string
  label: string
  /**
   * The name on the phone's tab bar, when the full one does not fit. Text is never set under 12px, so five
   * items across 320–390px have 64–78px each; "Programlarım" did not fit that and got cut, "Program" did.
   * The sidebar and the page heading keep the full label.
   */
  shortLabel?: string
  icon: ComponentType<{ className?: string }>
  /** Only the index route should match on its exact path; the rest match their subtree. */
  end?: boolean
  /**
   * Kept out of the phone tab bar's own row. The bar divides the full width between its items,
   * so past about five they stop being thumb-sized. These are not hidden from the phone: they
   * sit behind "Tümü", which lists every destination.
   */
  desktopOnly?: boolean
  /**
   * The phone tab bar's centre button: a raised round button in the brand colour (the members' "Ana Menü"), with
   * its label under it. Put it in the middle of the list; the sidebar shows it as an ordinary item.
   */
  center?: boolean
  /** Unread count shown next to the label; 0 or undefined shows nothing. */
  badge?: number
  /**
   * Heading this item sits under in the sidebar. Items carrying the same group must be listed
   * together; the heading is drawn when the group changes. Management grew to fourteen
   * destinations, and a flat list of fourteen is read by scanning every one of them. The phone
   * tab bar ignores groups — it shows the handful of items that are not {@link desktopOnly}.
   */
  group?: string
}

/** Small count next to a nav label — unread messages, today. */
function NavBadge({ count, className = '' }: { count: number; className?: string }) {
  return (
    <span
      aria-label={`${count} okunmamış`}
      className={`inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold leading-5 text-canvas ${className}`}
    >
      {count > 9 ? '9+' : count}
    </span>
  )
}

const baseClasses =
  'flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors'

/** Vertical navigation used on desktop by both portals. */
export function PortalSidebarNav({ items }: { items: PortalNavItem[] }) {
  let lastGroup: string | undefined

  return (
    <nav className="flex flex-col gap-1">
      {items.map((item) => {
        const { to, label, icon: Icon, end, badge, group } = item
        // A heading only where the group changes, so the items under it read as one block.
        const heading = group && group !== lastGroup ? group : null
        lastGroup = group

        return (
          <div key={to} className="contents">
            {heading ? (
              <p className="mt-3 px-3.5 pb-1 pt-2 text-xs font-bold uppercase tracking-[0.18em] text-text-muted first:mt-0">
                {heading}
              </p>
            ) : null}
            <NavLink
              viewTransition
              to={to}
              end={end}
              className={({ isActive }) =>
                `${baseClasses} ${
                  isActive
                    ? 'bg-primary text-canvas shadow-[0_0_20px_rgba(199,240,0,0.18)]'
                    : 'text-text-secondary hover:bg-white/5 hover:text-text-primary'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{label}</span>
              {badge ? <NavBadge count={badge} /> : null}
            </NavLink>
          </div>
        )
      })}
    </nav>
  )
}

/** How many destinations fit across a phone before the targets stop being thumb-sized. */
const PHONE_SLOTS = 6

/**
 * Bottom tab bar for phones. Members open this in the gym, so the targets are full-height
 * and the labels stay visible rather than collapsing to icons.
 *
 * <p>Management has far more destinations than fit: the bar takes the first few and the rest go
 * behind "Tümü", which opens the whole list. Before that, anything marked {@link desktopOnly} was
 * simply unreachable on a phone — the sidebar that holds it only exists from `lg` up.
 */
export function PortalTabBar({ items }: { items: PortalNavItem[] }) {
  const [isSheetOpen, setSheetOpen] = useState(false)
  const inBar = items.filter((item) => !item.desktopOnly)
  // The sheet is needed as soon as anything would be left out of the row — either because it is
  // marked desktopOnly, or because the row itself is full.
  const needsSheet = items.length > inBar.length || inBar.length > PHONE_SLOTS
  const shown = needsSheet ? inBar.slice(0, PHONE_SLOTS) : inBar
  const slots = shown.length + (needsSheet ? 1 : 0)
  const { pathname } = useLocation()
  // Where the bubble sits: the section the address is in, the way NavLink itself decides (exact for `end` items).
  const activeSlot = shown.findIndex(({ to, end }) => (end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`)))
  // The raised centre button shows its own state; the sliding bubble only serves the ordinary items.
  const bubbleSlot = activeSlot >= 0 && !shown[activeSlot].center ? activeSlot : -1

  // The sheet covers the page; Escape closes it, as does arriving somewhere new.
  useEffect(() => {
    if (!isSheetOpen) {
      return
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSheetOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isSheetOpen])

  return (
    <>
      {isSheetOpen ? (
        <AllDestinationsSheet items={items} onClose={() => setSheetOpen(false)} />
      ) : null}
      {/* A capsule of glass floating above the bottom edge, as on iOS: the page scrolls on under it. The current
          section sits in a bubble that springs across when another is chosen, rather than the colour just jumping. */}
      <nav className="portal-tab-bar safe-bottom safe-x pointer-events-none fixed inset-x-0 bottom-0 z-40 lg:hidden print:hidden">
        {/* The gap around the capsule is on this inner box: the safe-area classes on <nav> set its padding. */}
        <div className="px-3 pb-2.5">
          <div className="glass pointer-events-auto relative mx-auto flex max-w-[560px] rounded-[28px] p-1.5">
            {bubbleSlot >= 0 ? (
              <span
                aria-hidden="true"
                className="glass-bubble absolute inset-y-1.5 left-1.5 rounded-[22px] transition-transform duration-500 ease-spring motion-reduce:transition-none"
                style={{ width: `calc((100% - 0.75rem) / ${slots})`, transform: `translateX(${bubbleSlot * 100}%)` }}
              />
            ) : null}
            {shown.map(({ to, label, shortLabel, icon: Icon, end, badge, center }) =>
              center ? (
                <NavLink
                  viewTransition
                  key={to}
                  to={to}
                  end={end}
                  aria-label={label}
                  className="relative flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-end gap-0.5 px-1 text-xs font-semibold tracking-tight"
                >
                  {({ isActive }) => (
                    <>
                      {/* Raised above the capsule, ringed in the page colour so it reads as a button of its own. */}
                      <span
                        className={`-mt-7 flex h-14 w-14 items-center justify-center rounded-full border-4 border-canvas text-canvas shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-transform duration-300 ease-spring active:scale-95 ${
                          isActive ? 'bg-primary' : 'bg-primary/85'
                        }`}
                      >
                        <Icon className="h-6 w-6 shrink-0" />
                      </span>
                      <span className={`w-full truncate text-center ${isActive ? 'text-primary' : 'text-text-muted'}`}>{shortLabel ?? label}</span>
                    </>
                  )}
                </NavLink>
              ) : (
              <NavLink
                viewTransition
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `relative flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 text-xs font-semibold tracking-tight transition-colors duration-300 ${
                    isActive ? 'text-primary' : 'text-text-muted hover:text-text-secondary'
                  }`
                }
              >
                <span className="relative">
                  <Icon className="h-5 w-5 shrink-0" />
                  {badge ? <NavBadge count={badge} className="absolute -right-2.5 -top-1.5" /> : null}
                </span>
                <span className="w-full truncate text-center">{shortLabel ?? label}</span>
              </NavLink>
              ),
            )}
            {needsSheet ? (
              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                aria-expanded={isSheetOpen}
                className="relative flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 text-xs font-semibold tracking-tight text-text-muted transition-colors hover:text-text-secondary"
              >
                <span className="relative">
                  <MoreIcon className="h-5 w-5 shrink-0" />
                  {hiddenBadgeCount(items, shown) > 0 ? (
                    <NavBadge count={hiddenBadgeCount(items, shown)} className="absolute -right-2.5 -top-1.5" />
                  ) : null}
                </span>
                <span className="w-full truncate text-center">Tümü</span>
              </button>
            ) : null}
          </div>
        </div>
      </nav>
    </>
  )
}

/** Unread counts that would otherwise be invisible because their item is behind "Tümü". */
function hiddenBadgeCount(items: PortalNavItem[], shown: PortalNavItem[]): number {
  const visible = new Set(shown.map((item) => item.to))
  return items.reduce((total, item) => (visible.has(item.to) ? total : total + (item.badge ?? 0)), 0)
}

function MoreIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden="true">
      <circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  )
}

/** Every destination, grouped, as a full-height list a thumb can hit. */
function AllDestinationsSheet({ items, onClose }: { items: PortalNavItem[]; onClose: () => void }) {
  let lastGroup: string | undefined

  return (
    <div className="sheet-up glass-strong safe-top safe-bottom safe-x fixed inset-0 z-50 flex flex-col lg:hidden print:hidden">
      <div className="flex min-h-[64px] items-center border-b border-border px-4">
        <p className="font-display text-base font-bold uppercase tracking-wider text-text-primary">Tüm Bölümler</p>
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-8 pt-2">
        {items.map((item) => {
          const { to, label, icon: Icon, end, badge, group } = item
          const heading = group && group !== lastGroup ? group : null
          lastGroup = group

          return (
            <div key={to}>
              {heading ? (
                <p className="px-1 pb-1 pt-4 text-xs font-bold uppercase tracking-[0.18em] text-text-muted">
                  {heading}
                </p>
              ) : null}
              <NavLink
                viewTransition
                to={to}
                end={end}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors ${
                    isActive ? 'bg-primary text-canvas' : 'text-text-secondary hover:bg-white/5'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1 truncate">{label}</span>
                {badge ? <NavBadge count={badge} /> : null}
              </NavLink>
            </div>
          )
        })}
      </div>
      {/* Closing is at the bottom, where the thumb that opened "Tümü" still is: no reach to the top corner. */}
      <div className="border-t border-border p-3">
        <button
          type="button"
          onClick={onClose}
          className="flex h-12 w-full items-center justify-center rounded-full border border-border-strong text-sm font-semibold uppercase tracking-wide text-text-secondary"
        >
          Kapat
        </button>
      </div>
    </div>
  )
}
